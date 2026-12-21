# -*- coding: utf-8 -*-
"""GitHub 涨星排行榜 V2 引擎单元测试"""

import json
import os
import sys
import unittest
from datetime import datetime, timedelta, timezone

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

# 确保可导入 backend 根目录模块
BACKEND_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import database
import github_ranking_v2
import models


class TestGithubRankingV2(unittest.TestCase):
    """验证多周期计算、快照全局排序、深度分页与导出功能"""

    def setUp(self):
        self.engine = create_engine("sqlite:///:memory:", connect_args={"check_same_thread": False})
        models.Base.metadata.create_all(bind=self.engine)
        self.Session = sessionmaker(autocommit=False, autoflush=False, bind=self.engine)
        self.db = self.Session()

        now = datetime.now(timezone.utc)
        today = now.date()

        # 构造 3 个测试仓库：A（近期加速）、B（稳定增长）、C（低速）
        repo_a = models.GithubRepo(
            full_name="org/repo-a",
            url="https://github.com/org/repo-a",
            description="加速爆发项目",
            language="Python",
            topics=["ai-agent", "llm"],
            stars_total=5000,
            created_at=(now - timedelta(days=60)).isoformat(),
            tier="S",
            source_flags=["gstars-7d"],
        )
        repo_b = models.GithubRepo(
            full_name="org/repo-b",
            url="https://github.com/org/repo-b",
            description="稳步增长项目",
            language="TypeScript",
            topics=["web"],
            stars_total=8000,
            created_at=(now - timedelta(days=120)).isoformat(),
            tier="A",
            source_flags=["trending"],
        )
        repo_c = models.GithubRepo(
            full_name="org/repo-c",
            url="https://github.com/org/repo-c",
            description="普通项目",
            language="Python",
            topics=["cli"],
            stars_total=300,
            created_at=(now - timedelta(days=200)).isoformat(),
            tier="B",
            source_flags=["github-search"],
        )
        self.db.add_all([repo_a, repo_b, repo_c])
        self.db.commit()

        # 写入最近 30 天每日涨星数据
        for d_offset in range(30):
            stat_d = today - timedelta(days=d_offset)
            # repo_a 最近 7 天每天 +100，之前每天 +10（加速度显著 > 1）
            gained_a = 100 if d_offset < 7 else 10
            # repo_b 每天稳定 +50
            gained_b = 50
            # repo_c 每天 +5
            gained_c = 5
            self.db.add_all([
                models.GithubDailyStar(repo_id=repo_a.id, stat_date=stat_d, stars_gained=gained_a),
                models.GithubDailyStar(repo_id=repo_b.id, stat_date=stat_d, stars_gained=gained_b),
                models.GithubDailyStar(repo_id=repo_c.id, stat_date=stat_d, stars_gained=gained_c),
            ])
        self.db.commit()

    def tearDown(self):
        self.db.close()
        self.engine.dispose()

    def test_multi_period_snapshot_and_pagination(self):
        # 7 日榜按日均涨星排序：repo-a (100/天) > repo-b (50/天) > repo-c (5/天)
        res = github_ranking_v2.query_ranking_snapshot(
            db=self.db,
            period="7d",
            sort_by="avg_daily_stars",
            page=1,
            page_size=2,
        )
        self.assertEqual(res["total"], 3)
        self.assertEqual(res["total_pages"], 2)
        self.assertTrue(res["has_next"])
        self.assertEqual(len(res["items"]), 2)
        self.assertEqual(res["items"][0]["name"], "org/repo-a")
        self.assertEqual(res["items"][0]["stars_gained"], 700)
        self.assertGreater(res["items"][0]["acceleration"], 2.0)

        # 使用同一个 snapshot_id 翻到第 2 页
        res_p2 = github_ranking_v2.query_ranking_snapshot(
            db=self.db,
            period="7d",
            sort_by="avg_daily_stars",
            page=2,
            page_size=2,
            snapshot_id=res["snapshot_id"],
        )
        self.assertEqual(res_p2["snapshot_id"], res["snapshot_id"])
        self.assertEqual(len(res_p2["items"]), 1)
        self.assertEqual(res_p2["items"][0]["name"], "org/repo-c")
        self.assertFalse(res_p2["has_next"])

    def test_language_topic_and_export(self):
        res_py = github_ranking_v2.query_ranking_snapshot(
            db=self.db,
            period="30d",
            language="python",
            topic="ai-agent",
            page=1,
            page_size=100,
        )
        self.assertEqual(res_py["total"], 1)
        self.assertEqual(res_py["items"][0]["name"], "org/repo-a")

        csv_text, mime, fname = github_ranking_v2.export_ranking_data(
            db=self.db,
            fmt="csv",
            period="7d",
        )
        self.assertIn("text/csv", mime)
        self.assertTrue(fname.endswith(".csv"))
        self.assertIn("org/repo-a", csv_text)

        json_text, j_mime, _ = github_ranking_v2.export_ranking_data(
            db=self.db,
            fmt="json",
            period="7d",
        )
        self.assertIn("application/json", j_mime)
        parsed = json.loads(json_text)
        self.assertEqual(len(parsed["items"]), 3)

    def test_published_within_days_filter(self):
        # repo_a 创建于 60 天前，repo_b 120 天前，repo_c 200 天前
        from unittest.mock import patch
        with patch.object(github_ranking_v2, "fetch_published_within_days_candidates", return_value=[]):
            res_90d = github_ranking_v2.query_ranking_snapshot(
                db=self.db,
                period="7d",
                published_within_days=90,
                page=1,
                page_size=100,
            )
            self.assertEqual(res_90d["total"], 1)
            self.assertEqual(res_90d["items"][0]["name"], "org/repo-a")


    def test_rolling_day_and_calendar_filter_on_same_snapshot(self):
        from unittest.mock import patch
        now = datetime.fromisoformat("2026-12-15T03:07:33+00:00")
        candidates = [
            dict(name="x/" + name, created_at=created, stars=stars)
            for name, created, stars in [
                ("expired", "2026-12-14T03:07:32Z", 999),
                ("edge", "2026-12-14T03:07:33Z", 200),
                ("today", "2026-12-14T16:00:00Z", 80),
                ("end", "2026-12-15T03:07:33Z", 50),
            ]
        ]
        with patch.object(github_ranking_v2, "datetime", wraps=datetime) as clock, patch.object(
            github_ranking_v2, "fetch_published_within_days_candidates", return_value=candidates
        ):
            clock.now.return_value = now
            args = dict(db=self.db, period="1d", published_within_days=1, min_stars=20)
            result = github_ranking_v2.query_ranking_snapshot(**args)
            self.assertEqual([r["stars_gained"] for r in result["items"]], [200, 80, 50])
            args["snapshot_id"] = result["snapshot_id"]
            clock.now.return_value = now + timedelta(hours=1)
            self.assertEqual(github_ranking_v2.query_ranking_snapshot(**args)["total"], 3)
            calendar = github_ranking_v2.query_ranking_snapshot(**args, calendar_day=True)
            self.assertEqual([r["stars_gained"] for r in calendar["items"]], [80, 50])


    def test_today_gap_repair_before_pagination(self):
        from unittest.mock import patch, Mock
        now = datetime.now(timezone.utc)
        midnight = github_ranking_v2._publication_start(now, 1)
        def response(*counts):
            r = Mock(status_code=200)
            r.json.return_value = dict(total_count=len(counts), items=[
                dict(full_name=f"org/r{n}", stargazers_count=n, created_at=midnight.isoformat())
                for n in counts])
            return r

        with patch.object(github_ranking_v2.requests.Session, "get", side_effect=[
            response(500, 50), response(420, 310, 200, 90)
        ]) as get:
            args = dict(db=self.db, period="1d", published_within_days=1, page_size=3)
            first = github_ranking_v2.query_ranking_snapshot(**args)
            second = github_ranking_v2.query_ranking_snapshot(**args, snapshot_id=first["snapshot_id"], page=2)
            self.assertEqual(get.call_count, 2)
            self.assertIn("stars:51..499", get.call_args_list[1].kwargs["params"]["q"])
            self.assertEqual(first["search_coverage"]["gap_checks"], 1)
            rows = first["items"] + second["items"]
            self.assertEqual([r["avg_daily_stars"] for r in rows], [500, 420, 310, 200, 90, 50])
            self.assertEqual([r["rank"] for r in rows], list(range(1, 7)))
            self.assertFalse(any(r["is_estimated"] for r in rows))


    def test_mixed_period_history_and_new_repo(self):
        from unittest.mock import patch
        now = datetime.now(timezone.utc)
        fresh = [dict(name="org/recent", stars=400, created_at=now.isoformat()),
                 dict(name="org/older", stars=6000, created_at=(now-timedelta(days=20)).isoformat())]
        history = [(now.date()-timedelta(days=i), 500) for i in range(5)]
        with patch.object(github_ranking_v2, "fetch_published_within_days_candidates", return_value=fresh), \
             patch.object(github_ranking_v2, "fetch_repo_star_history", return_value=history) as history_api:
            result = github_ranking_v2.query_ranking_snapshot(
                db=self.db, period="5d", published_within_days=30)
            self.assertEqual(history_api.call_count, 1)
            self.assertEqual(history_api.call_args.args[0], "org/older")
            self.assertEqual([r["avg_daily_stars"] for r in result["items"]], [500, 400])
            self.assertFalse(any(r["is_estimated"] for r in result["items"]))

    def test_unavailable_history_is_visible(self):
        from unittest.mock import patch
        created = (datetime.now(timezone.utc)-timedelta(days=10)).isoformat()
        with patch.object(github_ranking_v2, "fetch_published_within_days_candidates",
                          return_value=[dict(name="org/old", stars=900, created_at=created)]), \
             patch.object(github_ranking_v2, "fetch_repo_star_history", return_value=None):
            result = github_ranking_v2.query_ranking_snapshot(
                db=self.db, period="5d", published_within_days=12)
            self.assertTrue(result["items"][0]["is_estimated"])
            self.assertEqual(result["search_coverage"]["unverified_top100_candidates"], 1)
            self.assertFalse(result["search_coverage"]["complete"])


    def test_refresh_advances_to_unchecked_history(self):
        from unittest.mock import patch
        names = ["org/repo-a", "org/repo-b"]
        with patch.object(github_ranking_v2, "fetch_repo_star_history",
                          return_value=[(datetime.now(timezone.utc).date(), 100)]) as history:
            for _ in range(2):
                github_ranking_v2.sync_batch_history(self.db, limit=1, names=names, force=True)
            self.assertEqual({c.args[0] for c in history.call_args_list}, set(names))


class PublishedSearchTests(unittest.TestCase):
    def test_age_adjusted_top_k(self):
        from unittest.mock import patch, Mock
        now = datetime.now(timezone.utc)
        def response(age, stars):
            r = Mock(status_code=200)
            r.json.return_value = dict(total_count=1, items=[dict(
                full_name=f"org/r{age}", stargazers_count=stars,
                created_at=(now-timedelta(days=age)).isoformat())])
            return r
        with patch.object(github_ranking_v2.requests.Session, "get", side_effect=[
            response(0, 500), response(2, 900), response(5, 2700), response(7, 700)
        ]):
            rows = github_ranking_v2.fetch_published_within_days_candidates(7, target_count=2)
            self.assertEqual([r["stars"] for r in rows], [500, 2700])

    def test_next_page_uses_highest_remaining_daily_potential(self):
        from unittest.mock import patch, Mock
        now = datetime.now(timezone.utc)
        def response(age, stars, count=200):
            r = Mock(status_code=200, headers={})
            r.json.return_value = dict(total_count=count, items=[dict(
                full_name=f"org/r{age}-{stars}-{i}", stargazers_count=stars,
                created_at=(now-timedelta(days=age)).isoformat()) for i in range(100)])
            return r
        with patch.object(github_ranking_v2.requests.Session, "get", side_effect=[
            response(0, 20), response(2, 900), response(5, 100), response(7, 300),
            response(2, 800), response(7, 200), response(5, 80), response(0, 10)
        ]) as get:
            rows = github_ranking_v2.fetch_published_within_days_candidates(7)
            params = [c.kwargs["params"] for c in get.call_args_list]
            self.assertEqual(params[4]["q"], params[1]["q"])
            self.assertEqual(params[4]["page"], 2)
            self.assertEqual(len(rows), 800)

    def test_top_1000_for_dense_day(self):
        from unittest.mock import patch, Mock
        def search(url, params, **kwargs):
            r = Mock(status_code=200)
            offset = (params["page"] - 1) * 100
            r.json.return_value = dict(total_count=8000, items=[
                dict(full_name=f"org/{i}", stargazers_count=9000-i)
                for i in range(offset, offset+100)])
            return r
        with patch.object(github_ranking_v2.requests.Session, "get", side_effect=search) as get:
            rows = github_ranking_v2.fetch_published_within_days_candidates(1, target_count=2000)
            self.assertEqual(get.call_count, 10)
            self.assertEqual([r["stars"] for r in rows], list(range(9000,8000,-1)))

    def test_beijing_midnight(self):
        now = datetime.fromisoformat("2026-12-14T01:00:00+00:00")
        self.assertEqual(github_ranking_v2._publication_start(now, 1), now-timedelta(hours=24))
        self.assertEqual(github_ranking_v2._publication_start(now, 1, True).isoformat(),
                         "2026-12-13T16:00:00+00:00")

    def test_split_and_identity(self):
        from unittest.mock import patch, Mock
        def response(total, name):
            r = Mock(status_code=200)
            r.json.return_value = dict(total_count=total, incomplete_results=total > 1000, items=[dict(full_name=name)])
            return r
        with patch.object(github_ranking_v2.requests.Session, "get", side_effect=[
            response(1100, "a/lib-1"), response(1, "A/lib-1"), response(1, "b/lib-1")
        ]) as get:
            rows = github_ranking_v2.fetch_published_within_days_candidates(1, min_stars=0)
            self.assertEqual([r["name"] for r in rows], ["a/lib-1", "b/lib-1"])
            q = [c.kwargs["params"]["q"] for c in get.call_args_list]
            self.assertIn("stars:>=0", q[0])
            self.assertNotEqual(q[1], q[2])

    def test_partial(self):
        from unittest.mock import patch, Mock
        report = {}
        with patch.object(github_ranking_v2.requests.Session, "get", return_value=Mock(status_code=429)):
            github_ranking_v2.fetch_published_within_days_candidates(7, coverage=report)
        self.assertFalse(report["complete"])
        self.assertIn("http_429", report["issues"])


if __name__ == "__main__":
    unittest.main()
