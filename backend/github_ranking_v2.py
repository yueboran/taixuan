# -*- coding: utf-8 -*-
"""
GitHub 涨星排行榜 V2 引擎：多源候选扩库、官方 Star History 历史采集、多周期指标与快照深度分页
"""

import csv
import io
import json
import os
import threading
import time
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional, Tuple

import requests
from sqlalchemy import func
from sqlalchemy.orm import Session

import github_ranking
import models
from database import SessionLocal

# 支持的周期天数映射
PERIOD_MAP: Dict[str, int] = {
    "1d": 1,
    "today": 1,
    "daily": 1,
    "3d": 3,
    "7d": 7,
    "week": 7,
    "weekly": 7,
    "15d": 15,
    "30d": 30,
    "month": 30,
    "monthly": 30,
    "60d": 60,
    "90d": 90,
    "180d": 180,
    "365d": 365,
}

# 分语言分段发现配置（借鉴 find-github 策略，绕过单次 Search API 1000 条限制）
DISCOVERY_LANGUAGES = [
    "Python",
    "TypeScript",
    "JavaScript",
    "Rust",
    "Go",
    "C++",
    "Java",
    "C",
]

STAR_BUCKETS = [
    "stars:50..200",
    "stars:201..1000",
    "stars:>1000",
]

# S/A/B/C/D 分级更新间隔（小时）
TIER_REFRESH_HOURS = {
    "S": 2,
    "A": 6,
    "B": 24,
    "C": 168,
    "D": 336,
}

# 后台采集任务锁，避免并发启动多个全量任务
_CRAWL_THREAD_LOCK = threading.Lock()


def parse_period_days(period: str) -> int:
    """将周期字符串标准化为天数"""
    key = str(period or "7d").strip().lower()
    if key in PERIOD_MAP:
        return PERIOD_MAP[key]
    if key.endswith("d") and key[:-1].isdigit():
        return max(1, min(365, int(key[:-1])))
    if key.isdigit():
        return max(1, min(365, int(key)))
    return 7


def _github_headers(token: Optional[str] = None) -> Dict[str, str]:
    tok = token or os.getenv("GITHUB_TOKEN")
    headers = {
        "User-Agent": "StarMap-RankingEngine/2.0",
        "Accept": "application/vnd.github.v3+json",
    }
    if tok:
        headers["Authorization"] = f"token {tok}"
    return headers


def _determine_tier(stars_total: int, avg_daily: float = 0.0) -> str:
    """根据星标与近期日均增速划分仓库更新等级"""
    if avg_daily >= 100 or stars_total >= 50000:
        return "S"
    if avg_daily >= 20 or stars_total >= 10000:
        return "A"
    if avg_daily >= 5 or stars_total >= 1000:
        return "B"
    if stars_total >= 100:
        return "C"
    return "D"


def fetch_gstars_candidates(
    window: str = "7d",
    max_count: int = 300,
) -> List[Dict[str, Any]]:
    """从 GStars API 分页拉取近期高增长候选仓库（免 Key，服务端已排序）"""
    url = "https://www.gstars.dev/api/trending"
    results: List[Dict[str, Any]] = []
    offset = 0

    while len(results) < max_count:
        batch_limit = min(100, max_count - len(results))
        try:
            resp = requests.get(
                url,
                params={"window": window, "limit": batch_limit, "offset": offset},
                timeout=15,
            )
            if resp.status_code != 200:
                break
            data = resp.json()
            items = data.get("items") or []
            if not items:
                break
            for item in items:
                full_name = item.get("full_name")
                if not full_name or "/" not in full_name:
                    continue
                results.append(
                    {
                        "name": full_name,
                        "url": f"https://github.com/{full_name}",
                        "description": item.get("description") or "暂无项目描述",
                        "language": item.get("language") or "未知",
                        "topics": item.get("topics") or [],
                        "stars": int(item.get("current_stars") or 0),
                        "created_at": item.get("created_at"),
                        "source": f"gstars-{window}",
                        "gstars_growth": int(item.get("stars_growth") or 0),
                    }
                )
            if not data.get("has_more"):
                break
            next_offset = data.get("next_offset")
            if next_offset is None or next_offset <= offset:
                break
            offset = next_offset
            time.sleep(0.3)
        except Exception as exc:
            print(f"[GStars] 抓取异常 (offset={offset}): {exc}")
            break

    return results


def fetch_segmented_search_candidates(
    target_count: int = 1000,
    token: Optional[str] = None,
    cursor_state: Optional[Dict[str, Any]] = None,
) -> Tuple[List[Dict[str, Any]], Dict[str, Any]]:
    """
    分语言 + 星数区间分段检索 GitHub Search API，扩大候选仓库覆盖范围。
    返回 (候选列表, 最新断点状态)。
    """
    headers = _github_headers(token)
    url = "https://api.github.com/search/repositories"
    candidates: List[Dict[str, Any]] = []
    seen = set()

    start_lang_idx = int((cursor_state or {}).get("lang_idx", 0))
    start_bucket_idx = int((cursor_state or {}).get("bucket_idx", 0))
    now = datetime.now(timezone.utc)
    recent_cutoff = (now - timedelta(days=365)).strftime("%Y-%m-%d")

    last_cursor = {"lang_idx": start_lang_idx, "bucket_idx": start_bucket_idx}

    for l_idx in range(start_lang_idx, len(DISCOVERY_LANGUAGES)):
        lang = DISCOVERY_LANGUAGES[l_idx]
        b_start = start_bucket_idx if l_idx == start_lang_idx else 0
        for b_idx in range(b_start, len(STAR_BUCKETS)):
            if len(candidates) >= target_count:
                last_cursor = {"lang_idx": l_idx, "bucket_idx": b_idx}
                return candidates, last_cursor

            bucket = STAR_BUCKETS[b_idx]
            query = f"language:{lang} {bucket} pushed:>={recent_cutoff}"
            for page in range(1, 3):  # 每段最多取前 2 页（200 条）
                if len(candidates) >= target_count:
                    break
                try:
                    resp = requests.get(
                        url,
                        params={
                            "q": query,
                            "sort": "stars",
                            "order": "desc",
                            "per_page": 100,
                            "page": page,
                        },
                        headers=headers,
                        timeout=12,
                    )
                    if resp.status_code == 403:
                        print("[SegmentedSearch] 触发 GitHub API 限流，暂停扩库")
                        return candidates, {"lang_idx": l_idx, "bucket_idx": b_idx}
                    if resp.status_code != 200:
                        break
                    items = resp.json().get("items") or []
                    if not items:
                        break
                    for item in items:
                        full_name = item.get("full_name")
                        if not full_name or full_name.lower() in seen:
                            continue
                        seen.add(full_name.lower())
                        candidates.append(
                            {
                                "name": full_name,
                                "url": item.get("html_url") or f"https://github.com/{full_name}",
                                "description": item.get("description") or "暂无项目描述",
                                "language": item.get("language") or lang,
                                "topics": item.get("topics") or [],
                                "stars": int(item.get("stargazers_count") or 0),
                                "created_at": item.get("created_at"),
                                "source": "github-search-segmented",
                            }
                        )
                    time.sleep(0.2)
                except Exception as exc:
                    print(f"[SegmentedSearch] 请求异常 ({lang}/{bucket}): {exc}")
                    break
            last_cursor = {"lang_idx": l_idx, "bucket_idx": b_idx + 1}

    return candidates, {"lang_idx": 0, "bucket_idx": 0}


def _publication_start(now, days, calendar_day=False):
    if days == 1 and calendar_day:
        local = now.astimezone(timezone(timedelta(hours=8)))
        return local.replace(hour=0, minute=0, second=0, microsecond=0).astimezone(timezone.utc)
    return now - timedelta(days=days)


def _active_days(created_at, now):
    if not created_at:
        return None
    try:
        created = datetime.fromisoformat(created_at.replace("Z", "+00:00"))
        return max(1, (now.date() - created.astimezone(timezone.utc).date()).days + 1)
    except (ValueError, TypeError):
        return None


def fetch_published_within_days_candidates(
    published_within_days: int,
    min_stars: int = 10,
    language: Optional[str] = None,
    target_count: int = 1000,
    token: Optional[str] = None,
    topic=None, max_stars=None, coverage=None, period_days=None, sort_by="avg_daily_stars",
    calendar_day=False, as_of=None,
) -> List[Dict[str, Any]]:
    """
    针对指定“X日内发布”窗口向 GitHub Search API 发起定向抓取，
    确保本地候选池拥有足够多对应时间窗口的新发布项目。
    """
    if published_within_days <= 0:
        return []

    headers = _github_headers(token)
    url = "https://api.github.com/search/repositories"
    from collections import deque

    now = as_of or datetime.now(timezone.utc)
    end = int(now.timestamp())
    start = int(_publication_start(now, published_within_days, calendar_day).timestamp())
    today = published_within_days == 1
    target_count = min(target_count, 1000)
    period_days = period_days or published_within_days
    midnight = now.replace(hour=0, minute=0, second=0, microsecond=0)
    # Separate the youngest cohorts and the history boundary. Older cohorts
    # share a denominator, so one descending query covers their upper bounds.
    bounds = {start, end + 1}
    if not today:
        for age in (1, 3, 7, 15, 31, 63, 127, 255, period_days):
            boundary = int((midnight - timedelta(days=age - 1)).timestamp())
            if age <= period_days and start < boundary <= end:
                bounds.add(boundary)
    bounds = sorted(bounds)
    queue = deque((lo, hi - 1, 1, None) for lo, hi in reversed(list(zip(bounds, bounds[1:]))))
    priorities = {}

    def denominator(age):
        return min(age, period_days) if sort_by == "avg_daily_stars" else 1

    def potential(row):
        age = _active_days(row["created_at"], now) or 1
        return row["stars"] / denominator(age)

    filters = [f"stars:>={max(0, min_stars)}", "is:public"]
    if language:
        filters.append(f'language:"{language.strip()}"')
    if topic:
        filters.append(f"topic:{topic.strip()}")
    if max_stars is not None:
        filters[0] = f"stars:{max(0, min_stars)}..{max_stars}"

    def stamp(ts):
        return datetime.fromtimestamp(ts, timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")

    results = []
    seen = set()
    budget = 14 if "Authorization" in headers else 10
    deadline = time.monotonic() + 32
    issues = set()
    calls = 0
    checks = 0
    previous = None
    discarded_bound = 0
    with requests.Session() as session:
        while queue and calls < budget:
            if time.monotonic() >= deadline:
                issues.add("deadline")
                break
            if not today:
                # Unvisited ranges first, then whichever next page can rank highest.
                queue = deque(sorted(queue, key=lambda q: -priorities.get(q, float("inf"))))
            lo, hi, page, band = queue.popleft()
            clauses = filters.copy()
            if band:
                clauses[0] = f"stars:{band[0]}..{band[1]}"
            query = " ".join([f"created:{stamp(lo)}..{stamp(hi)}", *clauses])
            calls += 1
            try:
                resp = session.get(url, params={"q": query, "sort": "stars", "order": "desc",
                                    "per_page": 100, "page": page}, headers=headers, timeout=12)
                if resp.status_code != 200:
                    if coverage is not None and resp.status_code in (403, 429):
                        coverage["reset_at"] = resp.headers.get("X-RateLimit-Reset")
                    issues.add(f"http_{resp.status_code}")
                    break
                data = resp.json()
                items = data["items"]
                total = data["total_count"]
                # For today, GitHub's descending stars order is the requested order.
                # Do not spend the top-K budget on arbitrary time slices.
                if data.get("incomplete_results"):
                    if lo < hi:
                        mid = (lo + hi) // 2
                        queue.extend([(mid + 1, hi, 1, band), (lo, mid, 1, band)])
                    else:
                        issues.add("unsplittable")
                elif page * 100 < min(total, target_count if today else 1000):
                    next_page = (lo, hi, page + 1, band)
                    queue.append(next_page)
                    if items:
                        youngest = (now.date() - datetime.fromtimestamp(hi, timezone.utc).date()).days + 1
                        priorities[next_page] = items[-1].get("stargazers_count", 0) / denominator(youngest)
                elif not today and total > 1000:
                    issues.add("search_limit")
                if today and not band and lo == start and hi == end:
                    if coverage is not None and page == 1:
                        coverage["reported_total"] = total
                    gaps = []
                    for row in items:
                        stars = int(row.get("stargazers_count") or 0)
                        if previous is not None and previous - stars >= 20 and previous >= 2 * stars:
                            gaps.append((previous - stars, stars + 1, previous - 1))
                        previous = stars
                    for _, lower, upper in sorted(gaps, reverse=True)[:2 - checks]:
                        queue.appendleft((lo, hi, 1, (lower, upper)))
                        checks += 1
                if len(items) < min(100, total - (page - 1) * 100):
                    issues.add("short_page")
                for item in items:
                    full_name = item.get("full_name")
                    if not full_name or full_name.lower() in seen:
                        continue
                    seen.add(full_name.lower())
                    results.append(
                        {
                            "name": full_name,
                            "url": item.get("html_url") or f"https://github.com/{full_name}",
                            "description": item.get("description") or "暂无项目描述",
                            "language": item.get("language") or "未知",
                            "topics": item.get("topics") or [],
                            "stars": int(item.get("stargazers_count") or 0),
                            "created_at": item.get("created_at"),
                            "source": f"published-{published_within_days}d",
                        }
                    )
                results.sort(key=lambda r: (-potential(r), r["name"].lower()))
                if len(results) > target_count:
                    discarded_bound = max(discarded_bound, potential(results[target_count]))
                del results[target_count:]
                if not today and len(results) == target_count:
                    if queue and all(priorities.get(q, float("inf")) < potential(results[-1]) for q in queue):
                        discarded_bound = max(discarded_bound, max(priorities[q] for q in queue))
                        queue.clear()
                if queue and resp.headers.get("X-RateLimit-Remaining") == "0":
                    issues.add("rate_limit")
                    if coverage is not None:
                        coverage["reset_at"] = resp.headers.get("X-RateLimit-Reset")
                    break
            except (requests.RequestException, ValueError, KeyError, TypeError):
                issues.add("search_error")
                break
    if queue:
        issues.add("pending_ranges")
    if coverage is not None:
        if not today:
            coverage["unseen_daily_upper_bound"] = (
                max(discarded_bound, max((priorities[q] for q in queue), default=0))
                if sort_by == "avg_daily_stars" and not issues - {"pending_ranges", "deadline", "rate_limit"}
                and all(q in priorities for q in queue) else None
            )
        coverage.update(requests=calls, gap_checks=checks, candidates=len(results), issues=sorted(issues),
                        complete=not issues)
    return results


def upsert_candidate_repos(
    db: Session,
    raw_items: List[Dict[str, Any]],
) -> int:
    """将去重清洗后的候选仓库批量写入或更新到 github_repos 表"""
    if not raw_items:
        return 0

    now_iso = datetime.now(timezone.utc).isoformat()
    affected = 0

    names = [item["name"] for item in raw_items if item.get("name")]
    existing_map: Dict[str, models.GithubRepo] = {}
    if names:
        # 分块查询防止 SQLite IN 参数过多
        for idx in range(0, len(names), 400):
            chunk = names[idx : idx + 400]
            rows = db.query(models.GithubRepo).filter(func.lower(models.GithubRepo.full_name).in_([n.lower() for n in chunk])).all()
            for r in rows:
                existing_map[r.full_name.lower()] = r

    for item in raw_items:
        full_name = (item.get("name") or "").strip()
        if not full_name or "/" not in full_name:
            continue
        key = full_name.lower()
        stars = int(item.get("stars") or 0)
        src = item.get("source") or item.get("source_tool") or "hybrid"
        topics = item.get("topics") or []
        vel = float(item.get("star_velocity_per_day") or 0.0)

        repo = existing_map.get(key)
        if repo:
            if src.startswith("published-") or stars > (repo.stars_total or 0):
                repo.stars_total = stars
            if item.get("description") and item["description"] != "暂无项目描述":
                repo.description = item["description"]
            if item.get("language") and item["language"] != "未知":
                repo.language = item["language"]
            if topics:
                repo.topics = list(set((repo.topics or []) + topics))
            if item.get("created_at") and (src.startswith("published-") or not repo.created_at):
                repo.created_at = item["created_at"]
            flags = set(repo.source_flags or [])
            flags.add(src)
            repo.source_flags = list(flags)
            repo.tier = _determine_tier(repo.stars_total or 0, vel)
            repo.updated_at = now_iso
        else:
            repo = models.GithubRepo(
                full_name=full_name,
                url=item.get("url") or f"https://github.com/{full_name}",
                description=item.get("description") or "暂无项目描述",
                language=item.get("language") or "未知",
                topics=topics,
                stars_total=stars,
                created_at=item.get("created_at"),
                tier=_determine_tier(stars, vel),
                source_flags=[src],
                updated_at=now_iso,
            )
            db.add(repo)
            existing_map[key] = repo
        affected += 1

    db.commit()
    return affected


def fetch_repo_star_history(
    full_name: str,
    pages: int = 1,
    token: Optional[str] = None,
) -> Optional[List[Tuple[date, int]]]:
    """
    调用 GitHub 官方历史 Star API:
    GET /repos/{owner}/{repo}/stargazers/history?per_page=30
    单页返回最多 30 周（210 天）的每日增量。
    """
    headers = _github_headers(token)
    url = f"https://api.github.com/repos/{full_name}/stargazers/history"
    today_utc = datetime.now(timezone.utc).date()
    daily_points: Dict[date, int] = {}

    for page in range(1, pages + 1):
        try:
            resp = requests.get(
                url,
                params={"per_page": 30, "page": page},
                headers=headers,
                timeout=10,
            )
            if resp.status_code == 403 or resp.status_code == 429:
                return None
            if resp.status_code != 200:
                break
            weeks = resp.json()
            if not isinstance(weeks, list) or not weeks:
                break
            for week_obj in weeks:
                week_ts = week_obj.get("week")
                days_arr = week_obj.get("days") or []
                if week_ts is None or not isinstance(days_arr, list):
                    continue
                week_start = datetime.fromtimestamp(int(week_ts), tz=timezone.utc).date()
                for offset_idx, count in enumerate(days_arr[:7]):
                    stat_d = week_start + timedelta(days=offset_idx)
                    if stat_d > today_utc:
                        continue
                    daily_points[stat_d] = int(count or 0)
        except Exception as exc:
            print(f"[StarHistory] {full_name} page={page} 异常: {exc}")
            break

    return sorted(daily_points.items(), key=lambda x: x[0])


def save_repo_daily_stars(
    db: Session,
    repo: models.GithubRepo,
    points: List[Tuple[date, int]],
) -> int:
    """将解析后的每日 Star 增量写入 github_daily_stars 表"""
    if not points:
        return 0
    min_date = points[0][0]
    existing_rows = (
        db.query(models.GithubDailyStar)
        .filter(
            models.GithubDailyStar.repo_id == repo.id,
            models.GithubDailyStar.stat_date >= min_date,
        )
        .all()
    )
    existing_map = {r.stat_date: r for r in existing_rows}

    saved = 0
    for stat_d, gained in points:
        if stat_d in existing_map:
            existing_map[stat_d].stars_gained = gained
        else:
            db.add(
                models.GithubDailyStar(
                    repo_id=repo.id,
                    stat_date=stat_d,
                    stars_gained=gained,
                )
            )
        saved += 1

    repo.last_history_sync_at = datetime.now(timezone.utc).isoformat()
    db.commit()
    return saved


def _needs_history_sync(repo: models.GithubRepo, now_utc: datetime) -> bool:
    """判断仓库是否超过分级刷新间隔，需要重新同步 Star History"""
    if not repo.last_history_sync_at:
        return True
    try:
        last_dt = datetime.fromisoformat(repo.last_history_sync_at.replace("Z", "+00:00"))
        hours = TIER_REFRESH_HOURS.get(repo.tier or "B", 24)
        return last_dt.date() != now_utc.date() or (now_utc - last_dt) >= timedelta(hours=hours)
    except Exception:
        return True


def sync_batch_history(
    db: Session,
    limit: int = 100,
    pages: int = 1,
    token: Optional[str] = None,
    force: bool = False,
    names=None,
    deadline=None,
) -> Dict[str, int]:
    """批量同步候选仓库的官方历史 Star 数据（并发控制与限流保护）"""
    now_utc = datetime.now(timezone.utc)
    candidates = db.query(models.GithubRepo)
    if names is not None:
        candidates = candidates.filter(models.GithubRepo.full_name.in_(names))
    repos = (
        candidates.order_by(models.GithubRepo.stars_total.desc())
        .limit(max(limit * 2, 200))
        .all()
    )
    # Refreshing a ranking should advance through the unresolved contenders.
    # Avoid repeatedly spending the entire budget on the same first page.
    if names is not None:
        repos.sort(key=lambda r: not _needs_history_sync(r, now_utc))
    targets = [r for r in repos if force or _needs_history_sync(r, now_utc)][:limit]
    if not targets:
        return {"synced": 0, "rate_limited": 0}

    synced = 0
    rate_limited = 0

    limited = threading.Event()

    def _worker(repo_id: int, full_name: str) -> Tuple[int, Optional[List[Tuple[date, int]]]]:
        if limited.is_set() or (deadline is not None and time.monotonic() >= deadline):
            return repo_id, []
        pts = fetch_repo_star_history(full_name, pages=pages, token=token)
        if pts is None:
            limited.set()
        return repo_id, pts

    repo_by_id = {r.id: r for r in targets}
    job_args = [(r.id, r.full_name) for r in targets]
    with ThreadPoolExecutor(max_workers=6) as executor:
        futures = [executor.submit(_worker, rid, fname) for rid, fname in job_args]
        for fut in as_completed(futures):
            repo_id, pts = fut.result()
            if pts is None:
                rate_limited += 1
                continue
            repo_obj = repo_by_id.get(repo_id)
            if repo_obj and pts:
                save_repo_daily_stars(db, repo_obj, pts)
                synced += 1

    return {"synced": synced, "rate_limited": rate_limited}


def ensure_seed_candidates(db: Session, token: Optional[str] = None) -> None:
    """当本地候选库为空时，自动通过 GStars + 现有双引擎初始化一批优质候选"""
    total = db.query(func.count(models.GithubRepo.id)).scalar() or 0
    if total > 0:
        return

    seed_items: List[Dict[str, Any]] = []
    try:
        seed_items.extend(fetch_gstars_candidates(window="7d", max_count=200))
    except Exception:
        pass
    try:
        hybrid_items = github_ranking.fetch_hybrid_merged_rankings(
            period="weekly", days=7, min_stars=30, token=token
        )
        seed_items.extend(hybrid_items)
    except Exception:
        pass

    if seed_items:
        upsert_candidate_repos(db, seed_items)
        # 首屏快速同步前 60 个高星仓库的历史 Star 数据
        sync_batch_history(db, limit=60, pages=1, token=token)


def build_ranking_snapshot(
    db: Session,
    period_days: int = 7,
    sort_by: str = "avg_daily_stars",
    as_of=None,
) -> models.GithubRankingSnapshot:
    """
    基于本地持久化的候选仓库与每日涨星明细，计算全局多周期指标并生成固定快照。
    """
    period_days = max(1, min(365, period_days))
    today_utc = datetime.now(timezone.utc).date()
    now_utc = datetime.now(timezone.utc)
    start_period = today_utc - timedelta(days=period_days - 1)
    start_7d = today_utc - timedelta(days=6)
    start_30d = today_utc - timedelta(days=29)
    earliest_date = min(start_period, start_30d)

    repos = db.query(models.GithubRepo).all()
    if not repos:
        snap = models.GithubRankingSnapshot(
            period_days=period_days, sort_by=sort_by, total_repos=0
        )
        db.add(snap)
        db.commit()
        return snap

    # 一次性聚合查询所有仓库在区间内的每日涨星，避免 N+1 查询
    daily_rows = (
        db.query(
            models.GithubDailyStar.repo_id,
            models.GithubDailyStar.stat_date,
            models.GithubDailyStar.stars_gained,
        )
        .filter(models.GithubDailyStar.stat_date >= earliest_date)
        .all()
    )

    stats_by_repo: Dict[int, Dict[str, int]] = {}
    for r_id, s_date, gained in daily_rows:
        bucket = stats_by_repo.setdefault(
            r_id, {"period": 0, "d7": 0, "d30": 0, "days_recorded": 0}
        )
        val = int(gained or 0)
        if s_date >= start_period:
            bucket["period"] += val
            bucket["days_recorded"] += 1
        if s_date >= start_7d:
            bucket["d7"] += val
        if s_date >= start_30d:
            bucket["d30"] += val

    computed_rows: List[Dict[str, Any]] = []
    for repo in repos:
        known_age = _active_days(repo.created_at, now_utc)
        days_active = known_age or 30

        rec = stats_by_repo.get(repo.id)
        if known_age is not None and days_active <= period_days:
            stars_gained = repo.stars_total or 0
            avg_daily = round(stars_gained / days_active, 2)
            acceleration = 1.0
            if rec:
                acceleration = round((rec["d7"] / min(7, days_active)) /
                                     max(rec["d30"] / min(30, days_active), 1.0), 2)
            is_estimated = False
        elif rec and rec["days_recorded"] >= min(period_days, days_active):
            stars_gained = rec["period"]
            eff_days = min(period_days, max(1, days_active))
            avg_daily = round(stars_gained / eff_days, 2)
            avg_7d = rec["d7"] / min(7, max(1, days_active))
            avg_30d = rec["d30"] / min(30, max(1, days_active))
            acceleration = round(avg_7d / max(avg_30d, 1.0), 2)
            is_estimated = False
        else:
            # 尚未拉取到历史 Star 时使用总星数 ÷ 上线天数安全兜底
            avg_daily = round((repo.stars_total or 0) / max(1, days_active), 2)
            stars_gained = int(round(avg_daily * min(period_days, max(1, days_active))))
            acceleration = 1.0
            is_estimated = True

        computed_rows.append(
            {
                "repo_id": repo.id,
                "stars_gained": stars_gained,
                "avg_daily_stars": avg_daily,
                "acceleration": acceleration,
                "stars_total": repo.stars_total or 0,
                "is_estimated": is_estimated,
            }
        )

    # 全局排序：主排序指标降序 + repo_id 升序（确保相等时排序绝对稳定）
    sort_key = sort_by if sort_by in ("stars_gained", "avg_daily_stars", "acceleration") else "avg_daily_stars"
    computed_rows.sort(key=lambda x: (-float(x[sort_key]), int(x["repo_id"])))

    snap = models.GithubRankingSnapshot(
        period_days=period_days,
        sort_by=sort_key,
        total_repos=len(computed_rows),
    )
    if as_of is not None:
        snap.created_at = as_of.isoformat()
    db.add(snap)
    db.flush()

    item_objs = [
        models.GithubRankingItem(
            snapshot_id=snap.id,
            repo_id=row["repo_id"],
            rank=idx + 1,
            stars_gained=row["stars_gained"],
            avg_daily_stars=row["avg_daily_stars"],
            acceleration=row["acceleration"],
            stars_total=row["stars_total"],
            is_estimated=row["is_estimated"],
        )
        for idx, row in enumerate(computed_rows)
    ]
    db.bulk_save_objects(item_objs)
    db.commit()
    return snap


def query_ranking_snapshot(
    db: Session,
    period: str = "7d",
    sort_by: str = "avg_daily_stars",
    page: int = 1,
    page_size: int = 100,
    snapshot_id: Optional[str] = None,
    language: Optional[str] = None,
    topic: Optional[str] = None,
    min_stars: Optional[int] = None,
    max_stars: Optional[int] = None,
    created_days: Optional[str] = None,
    published_within_days: Optional[int] = None,
    force_refresh: bool = False,
    token: Optional[str] = None,
    calendar_day: bool = False,
) -> Dict[str, Any]:
    """
    查询固定快照并执行服务端全局筛选与深度分页（100～200 条/页）。
    支持任意 published_within_days（X日内发布）定向抓取与精确过滤。
    """
    if not published_within_days:
        ensure_seed_candidates(db, token=token)
    period_days = parse_period_days(period)
    sort_key = sort_by if sort_by in ("stars_gained", "avg_daily_stars", "acceleration") else "avg_daily_stars"
    page = max(1, page)
    page_size = max(1, min(500, page_size))

    as_of = datetime.now(timezone.utc).replace(microsecond=0)
    today_net = published_within_days == 1 and period_days == 1 and sort_key != "acceleration"
    coverage = None
    if published_within_days and published_within_days > 0:
        if force_refresh or (not snapshot_id and page == 1):
            coverage = {}
            history_deadline = time.monotonic() + (36 if period_days > 203 else 48)
            fresh_items = fetch_published_within_days_candidates(
                published_within_days=published_within_days,
                min_stars=min_stars if min_stars is not None else 1,
                topic=topic, max_stars=max_stars, coverage=coverage,
                language=language,
                calendar_day=calendar_day, as_of=as_of,
                target_count=1000, period_days=period_days, sort_by=sort_key,
                token=token,
            )
            if fresh_items:
                upsert_candidate_repos(db, fresh_items)
                if not today_net:
                    now = datetime.now(timezone.utc)
                    older = [r["name"] for r in fresh_items
                             if sort_key == "acceleration" or
                             (_active_days(r.get("created_at"), now) or 99999) > period_days]
                    if older:
                        history = sync_batch_history(
                            db, limit=40 if "Authorization" in _github_headers(token) else 12,
                            pages=2 if period_days > 203 else 1, token=token,
                            names=older[:200], force=force_refresh, deadline=history_deadline)
                        coverage["history"] = history
                force_refresh = True

    snap: Optional[models.GithubRankingSnapshot] = None
    if snapshot_id and not force_refresh:
        snap = (
            db.query(models.GithubRankingSnapshot)
            .filter(models.GithubRankingSnapshot.id == snapshot_id)
            .first()
        )

    if not snap and not force_refresh:
        # 复用 30 分钟内同周期同排序的最新快照
        cutoff = (datetime.now(timezone.utc) - timedelta(minutes=30)).isoformat()
        snap = (
            db.query(models.GithubRankingSnapshot)
            .filter(
                models.GithubRankingSnapshot.period_days == period_days,
                models.GithubRankingSnapshot.sort_by == sort_key,
                models.GithubRankingSnapshot.created_at >= cutoff,
            )
            .order_by(models.GithubRankingSnapshot.created_at.desc())
            .first()
        )

    if not snap:
        snap = build_ranking_snapshot(db, period_days=period_days, sort_by=sort_key,
                                      as_of=as_of if published_within_days == 1 else None)

    query = (
        db.query(models.GithubRankingItem, models.GithubRepo)
        .join(models.GithubRepo, models.GithubRankingItem.repo_id == models.GithubRepo.id)
        .filter(models.GithubRankingItem.snapshot_id == snap.id)
    )

    if language:
        query = query.filter(func.lower(models.GithubRepo.language) == language.strip().lower())
    if min_stars is not None:
        query = query.filter(models.GithubRankingItem.stars_total >= min_stars)
    if max_stars is not None:
        query = query.filter(models.GithubRankingItem.stars_total <= max_stars)

    if created_days:
        now_utc = datetime.now(timezone.utc)
        if created_days == "<7":
            query = query.filter(models.GithubRepo.created_at >= (now_utc - timedelta(days=7)).isoformat())
        elif created_days == "7-30":
            query = query.filter(
                models.GithubRepo.created_at >= (now_utc - timedelta(days=30)).isoformat(),
                models.GithubRepo.created_at < (now_utc - timedelta(days=7)).isoformat(),
            )
        elif created_days == "30-180":
            query = query.filter(
                models.GithubRepo.created_at >= (now_utc - timedelta(days=180)).isoformat(),
                models.GithubRepo.created_at < (now_utc - timedelta(days=30)).isoformat(),
            )
        elif created_days == "180-365":
            query = query.filter(
                models.GithubRepo.created_at >= (now_utc - timedelta(days=365)).isoformat(),
                models.GithubRepo.created_at < (now_utc - timedelta(days=180)).isoformat(),
            )
        elif created_days == ">365":
            query = query.filter(models.GithubRepo.created_at < (now_utc - timedelta(days=365)).isoformat())

    if published_within_days is not None and published_within_days > 0:
        if published_within_days == 1:
            if coverage is None and snapshot_id and snap.id == snapshot_id:
                as_of = datetime.fromisoformat(snap.created_at.replace("Z", "+00:00"))
            start = _publication_start(as_of, 1, calendar_day)
            # Accept both Z and +00:00 UTC timestamps at the inclusive boundaries.
            query = query.filter(models.GithubRepo.created_at >= start.isoformat()[:19],
                                 models.GithubRepo.created_at < (as_of + timedelta(seconds=1)).isoformat()[:19])
        else:
            query = query.filter(models.GithubRepo.created_at >= _publication_start(as_of, published_within_days).isoformat())

    if today_net:
        query = query.order_by(models.GithubRankingItem.stars_total.desc(), models.GithubRepo.full_name)
    else:
        query = query.order_by(models.GithubRankingItem.rank.asc())
    rows = query.all()

    # Topic 在内存中做大小写无关精确包含过滤（兼容 SQLite JSON 存储）
    if topic:
        t_lower = topic.strip().lower()
        rows = [
            (item, repo)
            for item, repo in rows
            if any(t_lower in str(t).lower() for t in (repo.topics or []))
        ]

    if coverage is not None and not today_net and sort_key == "avg_daily_stars":
        cutoff = rows[99][0].avg_daily_stars if len(rows) >= 100 else 0
        uncertain_top = sum(1 for item, _ in rows
                            if item.is_estimated and item.stars_total / period_days >= cutoff)
        coverage["unverified_top100_candidates"] = uncertain_top
        bound = coverage.get("unseen_daily_upper_bound")
        coverage["top100_cutoff"] = cutoff
        coverage["top100_checked"] = bool(
            cutoff > 0 and bound is not None and bound < cutoff and not uncertain_top
            and not any(item.is_estimated for item, _ in rows[:100])
        )
    if published_within_days:
        rows = rows[:1000]
    if coverage is not None and not today_net:
        uncertain = sum(1 for item, _ in rows if item.is_estimated)
        coverage["estimated_count"] = uncertain
        if uncertain:
            coverage.setdefault("issues", []).append("missing_history")
            coverage["complete"] = False
    total = len(rows)
    total_pages = max(1, (total + page_size - 1) // page_size)
    start_idx = (page - 1) * page_size
    sliced = rows[start_idx : start_idx + page_size]

    now_utc = datetime.now(timezone.utc)
    formatted_items: List[Dict[str, Any]] = []
    for item, repo in sliced:
        days_active = _active_days(repo.created_at, now_utc) or 30
        formatted_items.append(
            {
                "rank": start_idx + len(formatted_items) + 1,
                "name": repo.full_name,
                "url": repo.url,
                "description": repo.description,
                "language": repo.language,
                "topics": repo.topics or [],
                "stars": item.stars_total,
                "stars_gained": item.stars_total if today_net else item.stars_gained,
                "star_velocity_per_day": item.stars_total if today_net else item.avg_daily_stars,
                "avg_daily_stars": item.stars_total if today_net else item.avg_daily_stars,
                "acceleration": item.acceleration,
                "created_at": repo.created_at,
                "days_active": 1 if today_net else days_active,
                "is_estimated": False if today_net else item.is_estimated,
                "tier": repo.tier,
                "source_tool": "snapshot-v2",
                "captured_by": repo.source_flags or [],
            }
        )

    return {
        "snapshot_id": snap.id,
        "period": f"{period_days}d",
        "period_days": period_days,
        "sort_by": sort_key,
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": total_pages,
        "has_next": page < total_pages,
        "has_prev": page > 1,
        "updated_at": snap.created_at,
        "items": formatted_items,
        "search_coverage": coverage,
    }


def export_ranking_data(
    db: Session,
    fmt: str = "json",
    period: str = "7d",
    sort_by: str = "avg_daily_stars",
    snapshot_id: Optional[str] = None,
    language: Optional[str] = None,
    topic: Optional[str] = None,
    min_stars: Optional[int] = None,
    max_stars: Optional[int] = None,
    published_within_days: Optional[int] = None,
    limit: int = 1000,
    calendar_day: bool = False,
) -> Tuple[str, str, str]:
    """导出排行榜数据为 CSV 或 JSON，返回 (内容文本, MediaType, 文件名)"""
    result = query_ranking_snapshot(
        db=db,
        period=period,
        sort_by=sort_by,
        page=1,
        page_size=min(5000, max(1, limit)),
        snapshot_id=snapshot_id,
        language=language,
        topic=topic,
        min_stars=min_stars,
        max_stars=max_stars,
        calendar_day=calendar_day,
        published_within_days=published_within_days,
    )
    items = result["items"]
    ts_str = datetime.now().strftime("%Y%m%d_%H%M%S")

    if fmt.lower() == "csv":
        output = io.StringIO()
        writer = csv.writer(output)
        writer.writerow(
            [
                "rank",
                "name",
                "url",
                "language",
                "stars_total",
                "stars_gained",
                "avg_daily_stars",
                "acceleration",
                "created_at",
                "is_estimated",
                "description",
            ]
        )
        for it in items:
            writer.writerow(
                [
                    it["rank"],
                    it["name"],
                    it["url"],
                    it["language"],
                    it["stars"],
                    it["stars_gained"],
                    it["avg_daily_stars"],
                    it["acceleration"],
                    it["created_at"] or "",
                    it["is_estimated"],
                    (it["description"] or "").replace("\n", " "),
                ]
            )
        return output.getvalue(), "text/csv; charset=utf-8", f"github_ranking_{period}_{ts_str}.csv"

    payload = json.dumps(result, ensure_ascii=False, indent=2)
    return payload, "application/json; charset=utf-8", f"github_ranking_{period}_{ts_str}.json"


def _run_crawl_worker(task_id: str, target_count: int, token: Optional[str]) -> None:
    """后台异步执行候选扩库与历史 Star 同步任务"""
    db = SessionLocal()
    try:
        task = db.query(models.GithubCrawlTask).filter(models.GithubCrawlTask.id == task_id).first()
        if not task:
            return
        task.status = "running"
        db.commit()

        # 阶段 1：GStars 7d/30d 快速扩库
        g7 = fetch_gstars_candidates("7d", max_count=min(400, target_count))
        g30 = fetch_gstars_candidates("30d", max_count=min(400, target_count))
        upsert_candidate_repos(db, g7 + g30)
        task.processed_count = db.query(func.count(models.GithubRepo.id)).scalar() or 0
        db.commit()

        # 阶段 2：分语言分段 GitHub Search 扩库（支持断点续采）
        current_total = task.processed_count
        if current_total < target_count:
            needed = target_count - current_total
            search_items, next_cursor = fetch_segmented_search_candidates(
                target_count=min(needed, 1500),
                token=token,
                cursor_state=task.cursor_state,
            )
            upsert_candidate_repos(db, search_items)
            task.cursor_state = next_cursor
            task.processed_count = db.query(func.count(models.GithubRepo.id)).scalar() or 0
            db.commit()

        # 阶段 3：批量同步历史 Star 数据
        sync_batch_history(db, limit=min(200, target_count), pages=1, token=token)

        task.status = "completed"
        task.finished_at = datetime.now(timezone.utc).isoformat()
        db.commit()
    except Exception as exc:
        task = db.query(models.GithubCrawlTask).filter(models.GithubCrawlTask.id == task_id).first()
        if task:
            task.status = "failed"
            task.error_message = str(exc)
            task.finished_at = datetime.now(timezone.utc).isoformat()
            db.commit()
    finally:
        db.close()


def start_crawl_task(
    db: Session,
    target_count: int = 1000,
    token: Optional[str] = None,
) -> models.GithubCrawlTask:
    """触发后台批量采集任务（若已有正在运行的任务则直接返回该任务）"""
    with _CRAWL_THREAD_LOCK:
        running = (
            db.query(models.GithubCrawlTask)
            .filter(models.GithubCrawlTask.status == "running")
            .order_by(models.GithubCrawlTask.started_at.desc())
            .first()
        )
        if running:
            return running

        last_task = (
            db.query(models.GithubCrawlTask)
            .order_by(models.GithubCrawlTask.started_at.desc())
            .first()
        )
        task = models.GithubCrawlTask(
            task_type="full_sync",
            status="pending",
            target_count=max(100, min(10000, target_count)),
            processed_count=db.query(func.count(models.GithubRepo.id)).scalar() or 0,
            cursor_state=(last_task.cursor_state if last_task else {}),
        )
        db.add(task)
        db.commit()
        db.refresh(task)

        t = threading.Thread(
            target=_run_crawl_worker,
            args=(task.id, task.target_count, token),
            daemon=True,
        )
        t.start()
        return task


def get_crawl_status(db: Session) -> Dict[str, Any]:
    """获取最近一次采集任务状态与本地候选库统计"""
    total_repos = db.query(func.count(models.GithubRepo.id)).scalar() or 0
    synced_repos = (
        db.query(func.count(models.GithubRepo.id))
        .filter(models.GithubRepo.last_history_sync_at.isnot(None))
        .scalar()
        or 0
    )
    last_task = (
        db.query(models.GithubCrawlTask)
        .order_by(models.GithubCrawlTask.started_at.desc())
        .first()
    )
    return {
        "total_repos": total_repos,
        "synced_history_repos": synced_repos,
        "task": {
            "id": last_task.id,
            "status": last_task.status,
            "target_count": last_task.target_count,
            "processed_count": last_task.processed_count,
            "started_at": last_task.started_at,
            "finished_at": last_task.finished_at,
            "error_message": last_task.error_message,
        }
        if last_task
        else None,
    }
