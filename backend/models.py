from sqlalchemy import Column, String, Integer, Float, Boolean, JSON, ForeignKey, Date, UniqueConstraint, Index
from sqlalchemy.orm import relationship
from database import Base
import uuid
import datetime

def generate_uuid():
    return str(uuid.uuid4())

def get_time_ago():
    return "刚刚"

class User(Base):
    __tablename__ = "users"

    id = Column(String, primary_key=True, default=generate_uuid)
    email = Column(String, unique=True, index=True)
    username = Column(String)
    hashed_password = Column(String)
    avatarUrl = Column(String, nullable=True)
    created_at = Column(String, default=get_time_ago)

class Project(Base):
    __tablename__ = "projects"

    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("users.id"))
    name = Column(String, index=True)
    coverImage = Column(String, nullable=True)
    icon = Column(String)
    intro = Column(String)
    description = Column(String)
    auroraScore = Column(Float, default=0.0)
    radar = Column(JSON)  # {concept, research, planning, extension, evaluation}
    radarContributors = Column(JSON, nullable=True)
    ratingFields = Column(JSON, nullable=True)  # List[str]
    customInputs = Column(JSON, nullable=True)  # List[Dict]
    tags = Column(JSON)  # List[str]
    requireTitleField = Column(Boolean, default=False)
    commentsCount = Column(Integer, default=0)
    timeAgo = Column(String, default=get_time_ago)
    hotness = Column(String, default="0k")
    likes = Column(Integer, default=0)
    bookmarked = Column(Boolean, default=False)
    
    # 痛点共鸣与共创轨迹
    painPointCount = Column(Integer, default=0)
    inspirationSource = Column(String, nullable=True)
    inspirationAuthor = Column(String, nullable=True)
    inspirationAuthorRole = Column(String, nullable=True)
    coCreationTimeline = Column(JSON, nullable=True)  # 事件时间线列表
    
    comments = relationship("Comment", back_populates="project", cascade="all, delete-orphan")

class Comment(Base):
    __tablename__ = "comments"

    id = Column(String, primary_key=True, default=generate_uuid)
    project_id = Column(String, ForeignKey("projects.id"))
    author = Column(String)
    avatarUrl = Column(String, nullable=True)
    timeAgo = Column(String, default=get_time_ago)
    title = Column(String, nullable=True)
    content = Column(String)
    imageUrl = Column(String, nullable=True)
    images = Column(JSON, nullable=True)  # 图片列表
    type = Column(String, default="comment")  # 'comment' 或 'expansion'
    projectName = Column(String, nullable=True)
    category = Column(String, nullable=True)
    ratings = Column(JSON, nullable=True)  # 评分映射表
    customData = Column(JSON, nullable=True)  # 自定义键值对
    bookmarked = Column(Boolean, default=False)

    project = relationship("Project", back_populates="comments")

class Feedback(Base):
    """用户反馈模型：收集功能建议、体验吐槽、报错与合作意向"""
    __tablename__ = "feedbacks"

    id = Column(String, primary_key=True, default=generate_uuid)
    user_name = Column(String, default="热心星友")
    content = Column(String)
    contact = Column(String, nullable=True)  # 微信、邮箱或手机号
    feedback_type = Column(String, default="suggestion")  # suggestion(建议), bug(缺陷), complaint(吐槽), cooperation(合作定制)
    rating = Column(Integer, default=5)  # 1-5 星打分
    app_id = Column(String, nullable=True)  # 所属应用标识
    app_name = Column(String, nullable=True)  # 所属应用名称
    created_at = Column(String, default=get_time_ago)

class IdeaWish(Base):
    """创意许愿池模型：用于 C 端用户提脑洞、大众点赞投票与开发状态跟踪"""
    __tablename__ = "idea_wishes"

    id = Column(String, primary_key=True, default=generate_uuid)
    title = Column(String, index=True)  # 愿望/点子标题
    description = Column(String)  # 场景设想与痛点说明
    category = Column(String, default="趣味AI")  # 分类：趣味AI、效率神兵、创意生成、生活摸鱼等
    author_name = Column(String, default="匿名创想家")
    contact = Column(String, nullable=True)  # 留存联系方式，用于上线通知与算力激励
    votes = Column(Integer, default=1)  # 点赞投票数
    status = Column(String, default="collecting")  # collecting(征集中), in_dev(开发中), launched(已上线)
    target_app_id = Column(String, nullable=True)  # 上线后关联的应用标识或路由
    tags = Column(JSON, default=list)  # 标签列表
    created_at = Column(String, default=lambda: datetime.datetime.utcnow().strftime("%Y-%m-%d %H:%M"))

class KnowledgeItem(Base):
    """轻量通用知识捕获与沉淀模型"""
    __tablename__ = "knowledge_items"

    id = Column(String, primary_key=True, default=generate_uuid)
    user_id = Column(String, ForeignKey("users.id"), nullable=True, index=True)
    title = Column(String, index=True)
    content = Column(String)
    kind = Column(String, default="note", index=True)
    category = Column(String, default="待整理", index=True)
    tags = Column(JSON, default=list)
    summary = Column(String, default="")
    source_url = Column(String, nullable=True)
    source_title = Column(String, nullable=True)
    status = Column(String, default="inbox", index=True)
    confidence = Column(Float, default=0.0)
    classification_reason = Column(String, default="")
    related_ids = Column(JSON, default=list)
    favorite = Column(Boolean, default=False)
    created_at = Column(String, default=lambda: datetime.datetime.utcnow().isoformat())
    updated_at = Column(String, default=lambda: datetime.datetime.utcnow().isoformat())


class GithubRepo(Base):
    """GitHub 候选仓库主表：持久化存储发现的开源项目元数据与分层等级"""
    __tablename__ = "github_repos"

    id = Column(Integer, primary_key=True, autoincrement=True)
    full_name = Column(String, unique=True, index=True, nullable=False)  # 格式：owner/repo
    url = Column(String, nullable=False)
    description = Column(String, default="暂无项目描述")
    language = Column(String, default="未知", index=True)
    topics = Column(JSON, default=list)
    stars_total = Column(Integer, default=0, index=True)
    created_at = Column(String, nullable=True, index=True)  # ISO8601 建仓时间
    tier = Column(String, default="B", index=True)  # 更新分级：S/A/B/C/D
    source_flags = Column(JSON, default=list)  # 发现来源列表
    last_history_sync_at = Column(String, nullable=True)  # 上次同步 Star History 时间
    updated_at = Column(String, default=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat())

    daily_stars = relationship("GithubDailyStar", back_populates="repo", cascade="all, delete-orphan")


class GithubDailyStar(Base):
    """GitHub 每日涨星历史表：存储从官方 Star History API 解析出的日统计增量"""
    __tablename__ = "github_daily_stars"
    __table_args__ = (
        UniqueConstraint("repo_id", "stat_date", name="uq_repo_stat_date"),
        Index("ix_daily_star_repo_date", "repo_id", "stat_date"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    repo_id = Column(Integer, ForeignKey("github_repos.id", ondelete="CASCADE"), nullable=False, index=True)
    stat_date = Column(Date, nullable=False, index=True)
    stars_gained = Column(Integer, default=0)

    repo = relationship("GithubRepo", back_populates="daily_stars")


class GithubRankingSnapshot(Base):
    """GitHub 排行榜固定快照表：保证深度分页过程中全局排名稳定不漂移"""
    __tablename__ = "github_ranking_snapshots"

    id = Column(String, primary_key=True, default=generate_uuid)  # 即 snapshot_id
    period_days = Column(Integer, nullable=False, index=True)  # 1, 3, 7, 15, 30, 60, 90, 180, 365
    sort_by = Column(String, default="avg_daily_stars")
    total_repos = Column(Integer, default=0)
    created_at = Column(String, default=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat())


class GithubRankingItem(Base):
    """GitHub 排行榜快照明细表：存储各周期全局排序后的精确指标"""
    __tablename__ = "github_ranking_items"
    __table_args__ = (
        Index("ix_ranking_snapshot_rank", "snapshot_id", "rank"),
    )

    id = Column(Integer, primary_key=True, autoincrement=True)
    snapshot_id = Column(String, ForeignKey("github_ranking_snapshots.id", ondelete="CASCADE"), nullable=False, index=True)
    repo_id = Column(Integer, ForeignKey("github_repos.id", ondelete="CASCADE"), nullable=False, index=True)
    rank = Column(Integer, nullable=False)
    stars_gained = Column(Integer, default=0)
    avg_daily_stars = Column(Float, default=0.0)
    acceleration = Column(Float, default=1.0)  # 涨星加速度：7日均 ÷ 30日均
    stars_total = Column(Integer, default=0)
    is_estimated = Column(Boolean, default=False)  # 是否为降级估算值


class GithubCrawlTask(Base):
    """GitHub 批量采集任务与断点续采状态表"""
    __tablename__ = "github_crawl_tasks"

    id = Column(String, primary_key=True, default=generate_uuid)
    task_type = Column(String, default="full_sync")  # discover / history_sync / full_sync
    status = Column(String, default="pending", index=True)  # pending / running / completed / failed
    target_count = Column(Integer, default=1000)
    processed_count = Column(Integer, default=0)
    cursor_state = Column(JSON, default=dict)  # 断点状态：当前语言、页码、最后处理的 repo_id
    error_message = Column(String, nullable=True)
    started_at = Column(String, default=lambda: datetime.datetime.now(datetime.timezone.utc).isoformat())
    finished_at = Column(String, nullable=True)
