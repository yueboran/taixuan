from sqlalchemy.orm import Session
from sqlalchemy import or_, desc
import models, schemas
import uuid
import bcrypt

def hash_password(password: str) -> str:
    salt = bcrypt.gensalt()
    return bcrypt.hashpw(password.encode("utf-8"), salt).decode("utf-8")

def verify_password(plain_password: str, hashed_password: str) -> bool:
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        return False

def get_user_by_email(db: Session, email: str):
    return db.query(models.User).filter(models.User.email == email).first()

def create_user(db: Session, user: schemas.UserCreate):
    hashed_password = hash_password(user.password)
    db_user = models.User(
        email=user.email,
        username=user.username,
        hashed_password=hashed_password
    )
    db.add(db_user)
    db.commit()
    db.refresh(db_user)
    return db_user

def get_projects(db: Session, user_id: str, category: str = None, search: str = None, skip: int = 0, limit: int = 10):
    query = db.query(models.Project).filter(models.Project.user_id == user_id)
    total = query.count()
    projects = query.offset(skip).limit(limit).all()
    return projects, total

def get_project_by_id(db: Session, project_id: str, user_id: str):
    return db.query(models.Project).filter(models.Project.id == project_id, models.Project.user_id == user_id).first()

def create_project(db: Session, project: schemas.ProjectCreate, user_id: str):
    db_project = models.Project(
        user_id=user_id,
        name=project.name,
        coverImage=project.coverImage,
        icon=project.icon,
        intro=project.intro,
        description=project.description,
        auroraScore=project.auroraScore,
        radar=project.radar.model_dump(),
        radarContributors=project.radarContributors,
        tags=project.tags,
        ratingFields=project.ratingFields,
        customInputs=project.customInputs,
        painPointCount=project.painPointCount,
        inspirationSource=project.inspirationSource,
        inspirationAuthor=project.inspirationAuthor,
        inspirationAuthorRole=project.inspirationAuthorRole,
        requireTitleField=project.requireTitleField,
        coCreationTimeline=project.coCreationTimeline,
        commentsCount=0,
        likes=0,
        bookmarked=False
    )
    db.add(db_project)
    db.commit()
    db.refresh(db_project)
    return db_project

def update_project(db: Session, project_id: str, project_update: schemas.ProjectUpdate, user_id: str):
    db_project = get_project_by_id(db, project_id, user_id)
    if db_project:
        update_data = project_update.model_dump(exclude_unset=True)
        if "radar" in update_data:
            update_data["radar"] = update_data["radar"].model_dump() if hasattr(update_data["radar"], "model_dump") else update_data["radar"]
            
        for key, value in update_data.items():
            setattr(db_project, key, value)
        db.commit()
        db.refresh(db_project)
    return db_project

def create_project_comment(db: Session, project_id: str, comment: schemas.CommentCreate):
    db_comment = models.Comment(
        project_id=project_id,
        author=comment.author,
        avatarUrl=comment.avatarUrl,
        title=comment.title,
        content=comment.content,
        imageUrl=comment.imageUrl,
        images=comment.images,
        type=comment.type,
        projectName=comment.projectName,
        category=comment.category,
        ratings=comment.ratings,
        customData=comment.customData
    )
    db.add(db_comment)
    
    # 增加项目评论数
    db_project = db.query(models.Project).filter(models.Project.id == project_id).first()
    if db_project:
        db_project.commentsCount += 1
        
    db.commit()
    db.refresh(db_comment)
    return db_comment

def get_project_comments(db: Session, project_id: str, skip: int = 0, limit: int = 10):
    query = db.query(models.Comment).filter(models.Comment.project_id == project_id)
    total = query.count()
    comments = query.offset(skip).limit(limit).all()
    return comments, total

def toggle_bookmark_comment(db: Session, comment_id: str):
    db_comment = db.query(models.Comment).filter(models.Comment.id == comment_id).first()
    if db_comment:
        db_comment.bookmarked = not db_comment.bookmarked
        db.commit()
    return db_comment

def update_project_comment(db: Session, comment_id: str, comment_update: schemas.CommentUpdate):
    db_comment = db.query(models.Comment).filter(models.Comment.id == comment_id).first()
    if db_comment:
        update_data = comment_update.model_dump(exclude_unset=True)
        for key, value in update_data.items():
            setattr(db_comment, key, value)
        db.commit()
        db.refresh(db_comment)
    return db_comment

def delete_project_comment(db: Session, project_id: str, comment_id: str, user_id: str):
    db_comment = db.query(models.Comment).filter(models.Comment.id == comment_id).first()
    if db_comment:
        db.delete(db_comment)
        
        # 减少项目评论数
        db_project = get_project_by_id(db, project_id, user_id)
        if db_project and db_project.commentsCount > 0:
            db_project.commentsCount -= 1
            
        db.commit()
        return True
    return False

def delete_project(db: Session, project_id: str, user_id: str):
    db_project = get_project_by_id(db, project_id, user_id)
    if db_project:
        db.query(models.Comment).filter(models.Comment.project_id == project_id).delete(synchronize_session=False)
        db.delete(db_project)
        db.commit()
        return True
    return False

# ==================== 用户反馈与信息收集 ====================
def create_feedback(db: Session, feedback: schemas.FeedbackCreate):
    """保存用户反馈记录"""
    db_feedback = models.Feedback(
        user_name=feedback.user_name or "热心星友",
        content=feedback.content,
        contact=feedback.contact,
        feedback_type=feedback.feedback_type or "suggestion",
        rating=feedback.rating or 5,
        app_id=feedback.app_id,
        app_name=feedback.app_name
    )
    db.add(db_feedback)
    db.commit()
    db.refresh(db_feedback)
    return db_feedback

def get_feedbacks(db: Session, skip: int = 0, limit: int = 20):
    """获取用户反馈列表"""
    query = db.query(models.Feedback).order_by(desc(models.Feedback.id))
    total = query.count()
    items = query.offset(skip).limit(limit).all()
    return items, total

# ==================== 创意许愿池 (Idea Wish Pool) ====================
def create_idea_wish(db: Session, wish: schemas.IdeaWishCreate):
    """创建新的创意点子愿望"""
    db_wish = models.IdeaWish(
        title=wish.title,
        description=wish.description,
        category=wish.category or "趣味AI",
        author_name=wish.author_name or "匿名创想家",
        contact=wish.contact,
        votes=1,
        status="collecting",
        tags=wish.tags or []
    )
    db.add(db_wish)
    db.commit()
    db.refresh(db_wish)
    return db_wish

def get_idea_wishes(db: Session, category: str = "全部", status: str = "all", sort_by: str = "hot", skip: int = 0, limit: int = 30):
    """查询愿望列表（支持分类、状态与排序）"""
    query = db.query(models.IdeaWish)
    if category and category != "全部":
        query = query.filter(models.IdeaWish.category == category)
    if status and status != "all":
        query = query.filter(models.IdeaWish.status == status)

    if sort_by == "new":
        query = query.order_by(desc(models.IdeaWish.created_at))
    else:
        # 默认按点赞热度排序
        query = query.order_by(desc(models.IdeaWish.votes), desc(models.IdeaWish.created_at))

    total = query.count()
    items = query.offset(skip).limit(limit).all()
    return items, total

def vote_idea_wish(db: Session, wish_id: str):
    """为创意点子点赞支持"""
    db_wish = db.query(models.IdeaWish).filter(models.IdeaWish.id == wish_id).first()
    if db_wish:
        db_wish.votes = (db_wish.votes or 0) + 1
        db.commit()
        db.refresh(db_wish)
        return db_wish
    return None

def init_default_wishes_if_empty(db: Session):
    """初次使用若为空，初始化高趣味与高转化创想种子数据"""
    if db.query(models.IdeaWish).count() == 0:
        seed_wishes = [
            {
                "title": "赛博功德木鱼 & 解压敲击器",
                "description": "敲一下功德+1，浮现各种佛系/摸鱼祝福弹幕，支持音效自定义，适合打工人上班解压抚平情绪。",
                "category": "生活摸鱼",
                "author_name": "打工小禅师",
                "votes": 128,
                "status": "launched",
                "target_app_id": "app-cyber-muyu",
                "tags": ["摸鱼解压", "音效", "好运加持"]
            },
            {
                "title": "朋友圈黄金嘴替与高情商神回复",
                "description": "输入领导/前任/朋友圈杠精发的一句话，生成「高情商回击」、「阴阳怪气幽默解构」、「优雅体面吹捧」多种风格回复。",
                "category": "趣味AI",
                "author_name": "社交观察家",
                "votes": 96,
                "status": "in_dev",
                "target_app_id": "app-social-replier",
                "tags": ["高情商", "社交黑科技", "防杠神嘴"]
            },
            {
                "title": "小红书爆款图文3秒吸睛拆解器",
                "description": "粘贴小红书笔记或文案，AI拆解其黄金前三秒钩子、情绪价值点与互动诱饵，一键生成同款结构爆款脚本。",
                "category": "效率神兵",
                "author_name": "自媒体操盘手",
                "votes": 75,
                "status": "in_dev",
                "target_app_id": "app-copy-deconstruct",
                "tags": ["自媒体", "流量变现", "爆款拆解"]
            },
            {
                "title": "电子书一键转精美排版工坊（书页工坊）",
                "description": "本地导入 TXT/EPUB 电子书，自动目录重构、精美字体排版与多端阅读预览导出。",
                "category": "效率神兵",
                "author_name": "太玄官方",
                "votes": 210,
                "status": "launched",
                "target_app_id": "app-page-studio",
                "tags": ["排版生产力", "电子书", "官方精品"]
            },
            {
                "title": "今日运势塔罗牌与赛博抽签",
                "description": "每日免费抽一次塔罗指引，结合 AI 深度解牌，生成专属唯美情绪签文，支持一键分享小红书与微信状态。",
                "category": "趣味AI",
                "author_name": "星象引路人",
                "votes": 64,
                "status": "collecting",
                "target_app_id": "app-tarot-divination",
                "tags": ["玄学娱乐", "情绪价值", "朋友圈分享"]
            }
        ]
        for w in seed_wishes:
            item = models.IdeaWish(
                title=w["title"],
                description=w["description"],
                category=w["category"],
                author_name=w["author_name"],
                votes=w["votes"],
                status=w["status"],
                target_app_id=w.get("target_app_id"),
                tags=w["tags"]
            )
            db.add(item)
        db.commit()
