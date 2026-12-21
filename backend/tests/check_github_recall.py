"""Opt-in public API smoke check. Uses an isolated SQLite database."""
import os
import sys
import time
from pathlib import Path
from datetime import datetime, timezone, timedelta

from sqlalchemy import create_engine
from sqlalchemy.orm import Session

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import github_ranking_v2 as ranking
import models


def check(days, period):
    engine = create_engine("sqlite://")
    models.GithubRepo.metadata.create_all(engine)
    with Session(engine) as db:
        result = ranking.query_ranking_snapshot(
            db, period=f"{period}d", published_within_days=days,
            min_stars=20, page_size=100, force_refresh=True)
        rows = result["items"]
        print(days, period, result["total"], result["search_coverage"], flush=True)
        print("leaders", [(r["name"], r["avg_daily_stars"], r["is_estimated"]) for r in rows[:5]], flush=True)
        if not rows:
            reset = result["search_coverage"].get("reset_at")
            if reset:
                time.sleep(max(5, min(90, int(reset) - time.time() + 3)))
            raise RuntimeError("no candidates")
        candidates = {name for name, in db.query(models.GithubRepo.full_name)}
        return rows, candidates


def compare(days, period, rows, candidates):
    now = datetime.now(timezone.utc)
    reference = {}
    for span in (days, 2):
        cutoff = (now - timedelta(days=span)).strftime("%Y-%m-%dT%H:%M:%SZ")
        response = ranking.requests.get("https://api.github.com/search/repositories",
            params={"q": f"created:>={cutoff} stars:>=20 is:public",
                    "per_page": 100, "sort": "stars", "order": "desc"}, timeout=15)
        response.raise_for_status()
        data = response.json()
        if data["incomplete_results"]:
            raise RuntimeError("incomplete reference")
        for r in data["items"]:
            created = datetime.fromisoformat(r["created_at"].replace("Z", "+00:00"))
            age = (now.date() - created.date()).days + 1
            reference[r["full_name"]] = r["stargazers_count"] / min(age, period)
    names = {r["name"] for r in rows}
    possible = {n for n, score in reference.items() if score >= rows[-1]["avg_daily_stars"]}
    print("reference", days, period, len(reference), "potential top100", len(possible),
          "outside candidates", sorted(possible - candidates),
          "outside top100", sorted(possible - names), flush=True)
    for k in (10, 20, 50, 100):
        if len(rows) < k:
            continue
        threshold = rows[k-1]["avg_daily_stars"]
        leaders = {r["name"] for r in rows[:k]}
        unresolved = {n for n, score in reference.items() if score > threshold and n not in leaders}
        print("rank", k, "threshold", threshold, "reference challengers", len(unresolved),
              "estimated", sum(r["is_estimated"] for r in rows[:k]), flush=True)
    samples = rows[:1] + [r for r in rows[1:] if r["days_active"] > period and not r["is_estimated"]][:1]
    for r in samples:
        response = ranking.requests.get("https://api.github.com/repos/" + r["name"] + "/stargazers/history",
                                        params={"per_page": 30}, timeout=15)
        if not response.ok:
            print("history unavailable", response.status_code, flush=True)
            break
        start = now.date() - timedelta(days=period - 1)
        gained = sum(count for week in response.json() for i, count in enumerate(week["days"])
                     if start <= datetime.fromtimestamp(week["week"], timezone.utc).date() + timedelta(days=i) <= now.date())
        print("history", r["name"], r["stars_gained"], gained, "delta", gained - r["stars_gained"], flush=True)


if __name__ == "__main__":
    os.environ.pop("GITHUB_TOKEN", None)
    cases = [(30, 15), (12, 5), (7, 7), (30, 30)]
    if len(sys.argv) == 3:
        cases = [(int(sys.argv[1]), int(sys.argv[2]))]
    for days, period in cases:
        for attempt in range(3):
            try:
                rows, candidates = check(days, period)
                break
            except RuntimeError:
                time.sleep(15)
        else:
            raise RuntimeError("no live result after retries")
        for attempt in range(3):
            try:
                compare(days, period, rows, candidates)
                break
            except ranking.requests.RequestException as exc:
                print("retry reference", exc, flush=True)
                time.sleep(63)
        else:
            raise RuntimeError("no reference after retries")
        if (days, period) != cases[-1]:
            time.sleep(63)
