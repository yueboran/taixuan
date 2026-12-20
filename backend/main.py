from fastapi import FastAPI, Depends, HTTPException, Query, UploadFile, File
from fastapi.staticfiles import StaticFiles
import shutil
import os
import uuid
from PIL import Image
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session
from typing import List, Optional, Dict

import models, schemas, crud, knowledge
from database import engine, get_db

# 创建数据库表
models.Base.metadata.create_all(bind=engine)

app = FastAPI(title="太玄 - Backend API", description="由 FastAPI 提供的高性能接口", version="1.0.0")

os.makedirs("data/avatars", exist_ok=True)
os.makedirs("data/images/uploads", exist_ok=True)
app.mount("/api/static", StaticFiles(directory="data"), name="static")

# 配置CORS跨域请求
cors_origins_str = os.getenv("CORS_ORIGINS", "*")
cors_origins = [origin.strip() for origin in cors_origins_str.split(",") if origin.strip()]

app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

def make_response(data: any = None, message: str = "success", code: int = 200) -> schemas.ApiResponse:
    return schemas.ApiResponse(code=code, message=message, data=data)

import agent
from pydantic import BaseModel

class AnalysisRequest(BaseModel):
    pass

@app.post("/api/analysis/run")
def run_opencode_analysis(db: Session = Depends(get_db)):
    report = agent.get_opencode_analysis(db)
    return make_response(data={"report": report})


from datetime import datetime, timedelta
import jwt
from jwt.exceptions import PyJWTError
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
import smtplib
from email.mime.text import MIMEText
import random
import os

SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-key-please-change")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 30 # 30 days

oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/api/auth/login")

def create_access_token(data: dict, expires_delta: Optional[timedelta] = None):
    to_encode = data.copy()
    if expires_delta:
        expire = datetime.utcnow() + expires_delta
    else:
        expire = datetime.utcnow() + timedelta(minutes=15)
    to_encode.update({"exp": expire})
    encoded_jwt = jwt.encode(to_encode, SECRET_KEY, algorithm=ALGORITHM)
    return encoded_jwt

def get_current_user(token: str = Depends(oauth2_scheme), db: Session = Depends(get_db)):
    credentials_exception = HTTPException(
        status_code=401,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, SECRET_KEY, algorithms=[ALGORITHM])
        email: str = payload.get("sub")
        if email is None:
            raise credentials_exception
    except PyJWTError:
        raise credentials_exception
    user = crud.get_user_by_email(db, email=email)
    if user is None:
        raise credentials_exception
    return user

from html_generation import create_router as create_html_generation_router
app.include_router(create_html_generation_router())

SMTP_SERVER = os.getenv("SMTP_SERVER", "smtp.qq.com")
SMTP_PORT = int(os.getenv("SMTP_PORT", 465))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASS = os.getenv("SMTP_PASS", "")

VERIFICATION_CODES = {}

@app.post("/api/auth/send-code", response_model=schemas.ApiResponse)
def send_verification_code(request: schemas.SendCodeRequest, db: Session = Depends(get_db)):
    db_user = crud.get_user_by_email(db, email=request.email)
    if db_user:
        raise HTTPException(status_code=400, detail="邮箱已被注册")
        
    code = f"{random.randint(0, 999999):06d}"
    
    VERIFICATION_CODES[request.email] = {
        "code": code,
        "expires_at": datetime.utcnow() + timedelta(minutes=5)
    }
    
    msg = MIMEText(f"【太玄】您的注册验证码是：{code}。该验证码 5 分钟内有效。请勿泄露给他人。", 'plain', 'utf-8')
    msg['Subject'] = "太玄 - 注册验证码"
    msg['From'] = SMTP_USER
    msg['To'] = request.email
    
    try:
        server = smtplib.SMTP_SSL(SMTP_SERVER, SMTP_PORT)
        server.login(SMTP_USER, SMTP_PASS)
        server.send_message(msg)
        server.quit()
    except Exception as e:
        print(f"Failed to send email: {e}")
        raise HTTPException(status_code=500, detail="发送邮件失败，请检查服务器配置")
        
    return make_response({"status": "success", "message": "验证码已发送"})

@app.post("/api/auth/register", response_model=schemas.ApiResponse)
def register(user: schemas.UserCreate, db: Session = Depends(get_db)):
    db_user = crud.get_user_by_email(db, email=user.email)
    if db_user:
        raise HTTPException(status_code=400, detail="邮箱已被注册")
        
    cached_code_data = VERIFICATION_CODES.get(user.email)
    if not cached_code_data:
        raise HTTPException(status_code=400, detail="请先获取验证码")
        
    if datetime.utcnow() > cached_code_data["expires_at"]:
        raise HTTPException(status_code=400, detail="验证码已过期，请重新获取")
        
    if cached_code_data["code"] != user.verificationCode:
        raise HTTPException(status_code=400, detail="验证码错误")
        
    if user.email in VERIFICATION_CODES:
        del VERIFICATION_CODES[user.email]
        
    new_user = crud.create_user(db=db, user=user)
    
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": new_user.email}, expires_delta=access_token_expires
    )
    return make_response({
        "access_token": access_token,
        "token_type": "bearer",
        "user": schemas.UserResponse.model_validate(new_user).model_dump()
    })

@app.post("/api/auth/login", response_model=schemas.ApiResponse)
def login(user: schemas.UserLogin, db: Session = Depends(get_db)):
    db_user = crud.get_user_by_email(db, email=user.email)
    if not db_user or not crud.verify_password(user.password, db_user.hashed_password):
        raise HTTPException(status_code=400, detail="邮箱或密码错误")
    
    access_token_expires = timedelta(minutes=ACCESS_TOKEN_EXPIRE_MINUTES)
    access_token = create_access_token(
        data={"sub": db_user.email}, expires_delta=access_token_expires
    )
    return make_response({
        "access_token": access_token,
        "token_type": "bearer",
        "user": schemas.UserResponse.model_validate(db_user).model_dump()
    })

@app.get("/api/auth/me", response_model=schemas.ApiResponse)
def read_users_me(current_user: models.User = Depends(get_current_user)):
    return make_response(schemas.UserResponse.model_validate(current_user).model_dump())

@app.post("/api/auth/me/avatar", response_model=schemas.ApiResponse)
async def upload_avatar(file: UploadFile = File(...), current_user: models.User = Depends(get_current_user), db: Session = Depends(get_db)):
    filename = f"{current_user.id}.webp"
    file_path = f"data/avatars/{filename}"
    
    try:
        with Image.open(file.file) as img:
            img.save(file_path, 'webp', quality=85)
    except Exception as e:
        raise HTTPException(status_code=400, detail="图片格式不支持或损坏")
        
    avatar_url = f"/api/static/avatars/{filename}"
    current_user.avatarUrl = avatar_url
    db.commit()
    
    return make_response({"avatarUrl": avatar_url})

@app.post("/api/upload/image", response_model=schemas.ApiResponse)
async def upload_image(file: UploadFile = File(...), current_user: models.User = Depends(get_current_user)):
    filename = f"{uuid.uuid4().hex}.webp"
    file_path = f"data/images/uploads/{filename}"
    
    try:
        with Image.open(file.file) as img:
            img.save(file_path, 'webp', quality=85)
    except Exception as e:
        raise HTTPException(status_code=400, detail="图片格式不支持或损坏")
        
    url = f"/api/static/images/uploads/{filename}"
    return make_response({"url": url})

@app.get("/api/projects", response_model=schemas.ApiResponse)
def read_projects(
    category: Optional[str] = Query(None),
    sortBy: Optional[str] = Query(None),
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    skip = (page - 1) * limit
    projects, total = crud.get_projects(db, user_id=current_user.id, category=category, skip=skip, limit=limit)
    
    # 将 SQLAlchemy 实体转换为 Pydantic Schema，防止 Any 序列化失败
    pydantic_projects = [schemas.Project.model_validate(p) for p in projects]
    paginated = schemas.PaginatedResponse(list=pydantic_projects, total=total, page=page, limit=limit)
    return make_response(paginated)

@app.get("/api/projects/{project_id}", response_model=schemas.ApiResponse)
def read_project(project_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    db_project = crud.get_project_by_id(db, project_id=project_id, user_id=current_user.id)
    if db_project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return make_response(schemas.Project.model_validate(db_project))

@app.post("/api/projects", response_model=schemas.ApiResponse)
def create_project(project: schemas.ProjectCreate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    db_project = crud.create_project(db=db, project=project, user_id=current_user.id)
    return make_response(schemas.Project.model_validate(db_project))

@app.put("/api/projects/{project_id}", response_model=schemas.ApiResponse)
def update_project(project_id: str, project_update: schemas.ProjectUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    db_project = crud.update_project(db, project_id, project_update, user_id=current_user.id)
    if db_project is None:
        raise HTTPException(status_code=404, detail="Project not found")
    return make_response(schemas.Project.model_validate(db_project))

@app.post("/api/projects/{project_id}/comments", response_model=schemas.ApiResponse)
def create_comment_for_project(
    project_id: str, comment: schemas.CommentCreate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)
):
    # 验证项目归属权
    db_project = crud.get_project_by_id(db, project_id=project_id, user_id=current_user.id)
    if not db_project:
        raise HTTPException(status_code=404, detail="Project not found")
        
    db_comment = crud.create_project_comment(db=db, project_id=project_id, comment=comment)
    return make_response(schemas.Comment.model_validate(db_comment))

@app.get("/api/projects/{project_id}/comments", response_model=schemas.ApiResponse)
def read_project_comments(
    project_id: str,
    page: int = Query(1, ge=1),
    limit: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
    current_user: models.User = Depends(get_current_user)
):
    # 验证项目是否属于当前用户
    db_project = crud.get_project_by_id(db, project_id=project_id, user_id=current_user.id)
    if not db_project:
        raise HTTPException(status_code=404, detail="Project not found")
    skip = (page - 1) * limit
    comments, total = crud.get_project_comments(db, project_id=project_id, skip=skip, limit=limit)
    pydantic_comments = [schemas.Comment.model_validate(c) for c in comments]
    paginated = schemas.PaginatedResponse(list=pydantic_comments, total=total, page=page, limit=limit)
    return make_response(paginated)

@app.post("/api/projects/{project_id}/like")
def toggle_like_project(project_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    db_project = crud.get_project_by_id(db, project_id, current_user.id)
    if not db_project:
        raise HTTPException(status_code=404, detail="Project not found")
    db_project.likes += 1
    db.commit()
    return make_response({"status": "success", "currentCount": db_project.likes})

@app.post("/api/projects/{project_id}/bookmark")
def toggle_bookmark_project(project_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    db_project = crud.get_project_by_id(db, project_id, current_user.id)
    if not db_project:
        raise HTTPException(status_code=404, detail="Project not found")
    db_project.bookmarked = not db_project.bookmarked
    db.commit()
    return make_response({"status": "success", "bookmarked": db_project.bookmarked})

@app.post("/api/projects/{project_id}/comments/{comment_id}/bookmark")
def toggle_bookmark_comment(project_id: str, comment_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    # 验证项目归属权
    db_project = crud.get_project_by_id(db, project_id=project_id, user_id=current_user.id)
    if not db_project:
        raise HTTPException(status_code=404, detail="Project not found")
        
    db_comment = crud.toggle_bookmark_comment(db, comment_id)
    if not db_comment or db_comment.project_id != project_id:
        raise HTTPException(status_code=404, detail="Comment not found")
    return make_response({"status": "success", "bookmarked": db_comment.bookmarked})

@app.put("/api/projects/{project_id}/comments/{comment_id}", response_model=schemas.ApiResponse)
def update_project_comment(
    project_id: str, comment_id: str, comment_update: schemas.CommentUpdate, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)
):
    # 验证项目归属权
    db_project = crud.get_project_by_id(db, project_id=project_id, user_id=current_user.id)
    if not db_project:
        raise HTTPException(status_code=404, detail="Project not found")
    db_comment = crud.update_project_comment(db, comment_id, comment_update)
    if not db_comment or db_comment.project_id != project_id:
        raise HTTPException(status_code=404, detail="Comment not found")
    return make_response(schemas.Comment.model_validate(db_comment))

@app.delete("/api/projects/{project_id}/comments/{comment_id}", response_model=schemas.ApiResponse)
def delete_project_comment(
    project_id: str, comment_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)
):
    # 验证项目归属权
    db_project = crud.get_project_by_id(db, project_id=project_id, user_id=current_user.id)
    if not db_project:
        raise HTTPException(status_code=404, detail="Project not found")
    success = crud.delete_project_comment(db, project_id, comment_id, current_user.id)
    if not success:
        raise HTTPException(status_code=404, detail="Comment not found")
    return make_response({"status": "success", "id": comment_id})

@app.delete("/api/projects/{project_id}", response_model=schemas.ApiResponse)
def delete_project(project_id: str, db: Session = Depends(get_db), current_user: models.User = Depends(get_current_user)):
    success = crud.delete_project(db, project_id, current_user.id)
    if not success:
        raise HTTPException(status_code=404, detail="Project not found")
    return make_response({"status": "success", "id": project_id})

@app.get("/api/timeline", response_model=schemas.ApiResponse)
def get_timeline():
    # 临时返回空列表或Mock数据，防止前端报错
    return make_response([])

# ==================== 用户反馈与信息收集 ====================
@app.post("/api/feedback", response_model=schemas.ApiResponse, summary="提交用户反馈与痛点吐槽")
def create_feedback(feedback: schemas.FeedbackCreate, db: Session = Depends(get_db)):
    """接收C端用户反馈、评分、Bug及留资联系方式"""
    db_feedback = crud.create_feedback(db=db, feedback=feedback)
    return make_response(schemas.FeedbackResponse.model_validate(db_feedback).model_dump(), message="反馈已收悉，感谢您的支持！")

@app.get("/api/feedback/stats", response_model=schemas.ApiResponse, summary="获取反馈与愿望池生态统计")
def get_feedback_stats(db: Session = Depends(get_db)):
    """返回用户参与度、已采纳愿望数与共创热力指标"""
    crud.init_default_wishes_if_empty(db)
    wishes_count = db.query(models.IdeaWish).count()
    launched_count = db.query(models.IdeaWish).filter(models.IdeaWish.status == "launched").count()
    in_dev_count = db.query(models.IdeaWish).filter(models.IdeaWish.status == "in_dev").count()
    feedback_count = db.query(models.Feedback).count()
    return make_response({
        "total_wishes": wishes_count,
        "launched_wishes": launched_count,
        "in_dev_wishes": in_dev_count,
        "feedback_count": feedback_count,
        "community_members": 1520 + feedback_count * 3
    })

# ==================== 创意许愿池 (Idea Wish Pool) ====================
@app.get("/api/wishes", response_model=schemas.ApiResponse, summary="获取创意愿望池列表")
def list_idea_wishes(
    category: str = Query(default="全部"),
    status: str = Query(default="all"),
    sort_by: str = Query(default="hot"),
    skip: int = Query(default=0, ge=0),
    limit: int = Query(default=30, ge=1, le=100),
    db: Session = Depends(get_db)
):
    """查询愿望列表，支持分类、状态和热度排序"""
    crud.init_default_wishes_if_empty(db)
    items, total = crud.get_idea_wishes(
        db, category=category, status=status, sort_by=sort_by, skip=skip, limit=limit
    )
    res_list = [schemas.IdeaWishResponse.model_validate(w).model_dump() for w in items]
    return make_response({"list": res_list, "total": total})

@app.post("/api/wishes", response_model=schemas.ApiResponse, summary="提交新奇脑洞与愿望")
def submit_idea_wish(payload: schemas.IdeaWishCreate, db: Session = Depends(get_db)):
    """用户发起新奇小工具想法，进入大众投票与排期池"""
    wish = crud.create_idea_wish(db, payload)
    return make_response(
        schemas.IdeaWishResponse.model_validate(wish).model_dump(),
        message="愿望已成功投入许愿池，快喊好友来点赞吧！"
    )

@app.post("/api/wishes/{wish_id}/vote", response_model=schemas.ApiResponse, summary="为心仪愿望点赞投票")
def vote_wish(wish_id: str, db: Session = Depends(get_db)):
    """为创意点子点赞加权"""
    wish = crud.vote_idea_wish(db, wish_id)
    if not wish:
        raise HTTPException(status_code=404, detail="未找到该愿望条目")
    return make_response(
        schemas.IdeaWishResponse.model_validate(wish).model_dump(),
        message="投票成功！您的支持将加速该功能排期。"
    )

@app.post("/api/knowledge/classify", response_model=schemas.ApiResponse)
def classify_knowledge_item(payload: schemas.KnowledgeClassifyRequest):
    return make_response(knowledge.classify(payload.content, payload.title, payload.source_url))

@app.get("/api/knowledge/items", response_model=schemas.ApiResponse)
def read_knowledge_items(
    query: Optional[str] = Query(None),
    category: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    db: Session = Depends(get_db),
):
    items_query = db.query(models.KnowledgeItem)
    if category and category != "全部":
        items_query = items_query.filter(models.KnowledgeItem.category == category)
    if status:
        items_query = items_query.filter(models.KnowledgeItem.status == status)
    if query:
        like = f"%{query}%"
        items_query = items_query.filter(
            (models.KnowledgeItem.title.ilike(like)) | (models.KnowledgeItem.content.ilike(like))
        )
    items = items_query.order_by(models.KnowledgeItem.created_at.desc()).all()
    return make_response([schemas.KnowledgeItem.model_validate(item) for item in items])

@app.post("/api/knowledge/items", response_model=schemas.ApiResponse)
def create_knowledge_item(payload: schemas.KnowledgeItemCreate, db: Session = Depends(get_db)):
    result = knowledge.classify(payload.content, payload.title, payload.source_url)
    title = (payload.title or "").strip() or result.summary[:36] or "未命名灵感"
    item = models.KnowledgeItem(
        title=title,
        content=payload.content.strip(),
        kind=payload.kind or result.kind,
        category=payload.category or result.category,
        tags=payload.tags if payload.tags is not None else result.tags,
        summary=result.summary,
        source_url=payload.source_url,
        status=payload.status,
        confidence=result.confidence,
        classification_reason=result.reason,
    )
    db.add(item)
    db.flush()
    candidates = db.query(models.KnowledgeItem).all()
    item.related_ids = knowledge.related_item_ids(item, candidates)
    db.commit()
    db.refresh(item)
    return make_response(schemas.KnowledgeItem.model_validate(item), "已记录")

@app.patch("/api/knowledge/items/{item_id}", response_model=schemas.ApiResponse)
def update_knowledge_item(item_id: str, payload: schemas.KnowledgeItemUpdate, db: Session = Depends(get_db)):
    item = db.query(models.KnowledgeItem).filter(models.KnowledgeItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Knowledge item not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(item, field, value)
    item.updated_at = datetime.utcnow().isoformat()
    db.commit()
    db.refresh(item)
    return make_response(schemas.KnowledgeItem.model_validate(item), "已更新")

@app.delete("/api/knowledge/items/{item_id}", response_model=schemas.ApiResponse)
def delete_knowledge_item(item_id: str, db: Session = Depends(get_db)):
    item = db.query(models.KnowledgeItem).filter(models.KnowledgeItem.id == item_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Knowledge item not found")
    db.delete(item)
    db.commit()
    return make_response({"id": item_id}, "已删除")

@app.get("/api/knowledge/graph", response_model=schemas.ApiResponse)
def read_knowledge_graph(db: Session = Depends(get_db)):
    items = db.query(models.KnowledgeItem).order_by(models.KnowledgeItem.created_at.desc()).all()
    nodes = [{
        "id": item.id,
        "label": item.title,
        "kind": item.kind,
        "category": item.category,
        "tags": item.tags or [],
    } for item in items]
    edges = []
    seen = set()
    for item in items:
        for related_id in item.related_ids or []:
            edge_key = tuple(sorted((item.id, related_id)))
            if related_id != item.id and edge_key not in seen:
                seen.add(edge_key)
                edges.append({"source": item.id, "target": related_id})
    return make_response({"nodes": nodes, "edges": edges})


class FormatRequest(BaseModel):
    content: str

@app.post("/api/knowledge/format", response_model=schemas.ApiResponse)
def format_knowledge(payload: FormatRequest):
    result = agent.format_with_ai(payload.content)
    return make_response({"content": result})

class SearchRequest(BaseModel):
    query: str

@app.post("/api/knowledge/search", response_model=schemas.ApiResponse)
def search_knowledge(payload: SearchRequest):
    result = agent.search_with_ai(payload.query)
    return make_response({"results": result})

@app.post("/api/chat", response_model=schemas.ApiResponse)
def chat_with_llm(payload: schemas.ChatRequest):
    """
    OpenCode 与 SiliconFlow 大模型在线推理与深度思考对话接口
    """
    result = agent.chat_with_opencode(
        messages=payload.messages,
        model=payload.model,
        api_key=payload.api_key,
        base_url=payload.base_url,
        temperature=payload.temperature or 0.7,
        system_prompt=payload.system_prompt
    )
    return make_response(data=result)

@app.post("/api/chat/config-test", response_model=schemas.ApiResponse)
def test_opencode_config(payload: schemas.ChatConfigTestRequest):
    """
    检测 OpenCode 与大模型 API 连通性测试接口
    """
    test_msg = [{"role": "user", "content": "请回答 pong"}]
    result = agent.chat_with_opencode(
        messages=test_msg,
        model=payload.model or "deepseek-v3",
        api_key=payload.api_key,
        base_url=payload.base_url
    )
    return make_response(data=result)

@app.get("/api/opencode/models", response_model=schemas.ApiResponse)
def get_detected_opencode_models():
    """
    自动动态检测本地 OpenCode 程序支持的所有可用基座大模型列表
    """
    data = agent.detect_opencode_models()
    return make_response(data=data)

class BookInspectRequest(BaseModel):
    url: str

@app.post("/api/book/inspect", response_model=schemas.ApiResponse)
def inspect_book_url(payload: BookInspectRequest):
    """
    真实抓取并检测阅读页网址对应的书籍详情与总章节数
    """
    import urllib.request
    import re

    input_url = payload.url.strip()
    if not input_url:
        raise HTTPException(status_code=400, detail="请输入有效的阅读页网址")

    # 1. 针对 QQ 阅读进行专项精确检测
    m_read = re.search(r"book\.qq\.com/book-read/(\d+)/(\d+|\{n\})", input_url)
    m_detail = re.search(r"book\.qq\.com/book-(?:detail|chapter)/(\d+)", input_url)

    if m_read or m_detail:
        book_id = m_read.group(1) if m_read else m_detail.group(1)
        current_chapter = 1
        if m_read and m_read.group(2) != "{n}":
            try:
                current_chapter = int(m_read.group(2))
            except:
                current_chapter = 1

        detail_url = f"https://book.qq.com/book-detail/{book_id}"
        total_chapters = current_chapter
        book_title = f"QQ阅读·书籍_{book_id}"

        try:
            req = urllib.request.Request(
                detail_url,
                headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36"}
            )
            with urllib.request.urlopen(req, timeout=12) as response:
                content = response.read().decode("utf-8", errors="ignore")

                # 提取书名
                m_title = re.search(r"<title>(.*?)</title>", content, re.IGNORECASE)
                if m_title:
                    raw_title = m_title.group(1).split("_")[0].split("-")[0].strip()
                    if raw_title:
                        book_title = raw_title

                # 提取总章节数
                nums = [int(x) for x in re.findall(rf"/book-read/{book_id}/(\d+)", content)]
                if nums:
                    total_chapters = max(nums)

                m_cnt = re.search(r"(?:共|全部|总计)\s*(\d+)\s*章", content)
                if m_cnt:
                    total_chapters = max(total_chapters, int(m_cnt.group(1)))
        except Exception as e:
            pass

        return make_response(data={
            "kind": "qq",
            "book_id": book_id,
            "chapter": current_chapter,
            "total_chapters": max(total_chapters, current_chapter),
            "title": book_title,
            "message": f"成功识别《{book_title}》（书号 {book_id}），当前定位第 {current_chapter} 章，全书共 {max(total_chapters, current_chapter)} 章"
        })

    # 2. 连续模板 {n}
    if "{n}" in input_url:
        return make_response(data={
            "kind": "template",
            "book_id": None,
            "chapter": 1,
            "total_chapters": 50,
            "title": "自定义模板电子书",
            "message": "已识别连续章节 {n} 模板，支持批量抓取连续章节"
        })

    # 3. 普通网页
    return make_response(data={
        "kind": "article",
        "book_id": None,
        "chapter": 1,
        "total_chapters": 1,
        "title": "单篇网页文章",
        "message": "已解析常规网页，设定为单页完整保存模式"
    })


# ==========================================
# 4. GitHub 涨星排行榜与动量探测 (百猎罗捕数据源)
# 集成 github-discover 与 gh-momentum 双引擎
# ==========================================
import github_ranking

@app.get("/api/github/ranking")
def get_github_ranking_api(
    tool: str = Query("github-discover", description="工具类型: github-discover 或 gh-momentum"),
    period: str = Query("weekly", description="周期: daily, weekly, monthly"),
    days: int = Query(7, description="回溯天数"),
    min_velocity: Optional[float] = Query(None, description="最低日均星数增长速度"),
    max_velocity: Optional[float] = Query(None, description="最高日均星数增长速度"),
    min_stars: int = Query(20, description="最低Star总数"),
    language: Optional[str] = Query(None, description="编程语言"),
    page: int = Query(1, ge=1, description="当前页码"),
    per_page: int = Query(100, ge=1, le=100, description="每页返回数量"),
    limit: Optional[int] = Query(None, description="兼容旧版返回数量"),
    token: Optional[str] = Query(None, description="GitHub Token"),
    force_refresh: bool = Query(False, description="是否强制刷新")
):
    ranking_data = github_ranking.get_github_rankings(
        tool=tool,
        period=period,
        days=days,
        min_velocity=min_velocity,
        max_velocity=max_velocity,
        min_stars=min_stars,
        language=language,
        page=page,
        per_page=per_page,
        limit=limit,
        token=token,
        force_refresh=force_refresh
    )
    return make_response(data=ranking_data)


# ==========================================
# 4.1 GitHub 涨星排行榜 V2 (多周期历史统计、快照深度分页与导出)
# ==========================================
from fastapi.responses import Response
import github_ranking_v2

@app.get("/api/github/rankings")
def get_github_rankings_v2_api(
    period: str = Query("7d", description="周期: 1d, 3d, 7d, 15d, 30d, 60d, 90d, 180d, 365d 或任意天数"),
    sort: str = Query("avg_daily_stars", description="排序字段: stars_gained, avg_daily_stars, acceleration"),
    page: int = Query(1, ge=1, description="页码"),
    page_size: int = Query(100, ge=10, le=500, description="每页数量(100~200)"),
    snapshot_id: Optional[str] = Query(None, description="固定快照 ID"),
    language: Optional[str] = Query(None, description="编程语言过滤"),
    topic: Optional[str] = Query(None, description="Topic 过滤"),
    min_stars: Optional[int] = Query(None, description="最低累计星数"),
    max_stars: Optional[int] = Query(None, description="最高累计星数"),
    created_days: Optional[str] = Query(None, description="建仓时间区间: <7, 7-30, 30-180, 180-365, >365"),
    calendar_day: bool = Query(False, description="单日按北京时间自然日统计"),
    published_within_days: Optional[int] = Query(None, ge=0, description="限制发布天数以内(0或不传表示不限)"),
    force_refresh: bool = Query(False, description="是否强制重建快照"),
    token: Optional[str] = Query(None, description="可选 GitHub Token"),
    db: Session = Depends(get_db)
):
    data = github_ranking_v2.query_ranking_snapshot(
        db=db,
        period=period,
        sort_by=sort,
        page=page,
        page_size=page_size,
        snapshot_id=snapshot_id,
        language=language,
        topic=topic,
        min_stars=min_stars,
        max_stars=max_stars,
        created_days=created_days,
        calendar_day=calendar_day,
        published_within_days=published_within_days,
        force_refresh=force_refresh,
        token=token,
    )
    return make_response(data=data)


@app.post("/api/github/crawl/start")
def start_github_crawl_api(
    target_count: int = Query(1000, ge=100, le=10000, description="目标采集候选仓库总数"),
    token: Optional[str] = Query(None, description="可选 GitHub Token"),
    db: Session = Depends(get_db)
):
    task = github_ranking_v2.start_crawl_task(db=db, target_count=target_count, token=token)
    return make_response(data={
        "task_id": task.id,
        "status": task.status,
        "target_count": task.target_count,
        "processed_count": task.processed_count,
    })


@app.get("/api/github/crawl/status")
def get_github_crawl_status_api(db: Session = Depends(get_db)):
    return make_response(data=github_ranking_v2.get_crawl_status(db))


@app.get("/api/github/rankings/export")
def export_github_rankings_api(
    format: str = Query("csv", description="导出格式: csv 或 json"),
    period: str = Query("7d", description="周期"),
    sort: str = Query("avg_daily_stars", description="排序字段"),
    snapshot_id: Optional[str] = Query(None, description="快照 ID"),
    language: Optional[str] = Query(None, description="编程语言过滤"),
    topic: Optional[str] = Query(None, description="Topic 过滤"),
    min_stars: Optional[int] = Query(None, description="最低累计星数"),
    max_stars: Optional[int] = Query(None, description="最高累计星数"),
    calendar_day: bool = Query(False, description="单日按北京时间自然日统计"),
    published_within_days: Optional[int] = Query(None, ge=0, description="限制发布天数以内"),
    limit: int = Query(1000, ge=1, le=5000, description="导出条数上限"),
    db: Session = Depends(get_db)
):
    content, media_type, filename = github_ranking_v2.export_ranking_data(
        db=db,
        fmt=format,
        period=period,
        sort_by=sort,
        snapshot_id=snapshot_id,
        language=language,
        topic=topic,
        min_stars=min_stars,
        max_stars=max_stars,
        calendar_day=calendar_day,
        published_within_days=published_within_days,
        limit=limit,
    )
    return Response(
        content=content.encode("utf-8-sig") if format.lower() == "csv" else content.encode("utf-8"),
        media_type=media_type,
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


# ----------------------------------------------------
# 混元翻译模型 (Hy-MT2-1.8B) 智能翻译接口
# ----------------------------------------------------
from translation_service import translator_service

@app.on_event("startup")
def _startup_preload_translation():
    """后端启动时在后台异步预热混元翻译模型"""
    if hasattr(translator_service, "start_background_preload"):
        translator_service.start_background_preload()

class TranslateRequest(BaseModel):
    text: str
    target_lang: str = "zh"
    source_lang: Optional[str] = None
    terms: Optional[Dict[str, str]] = None
    max_new_tokens: Optional[int] = 512

class BatchTranslateRequest(BaseModel):
    texts: List[str]
    target_lang: str = "zh"
    terms: Optional[Dict[str, str]] = None
    max_new_tokens: Optional[int] = 1024

@app.post("/api/translate", summary="通用文本智能翻译 (Hy-MT2-1.8B)")
def api_translate(req: TranslateRequest):
    """调用本地部署的 Hy-MT2-1.8B 模型进行单段文本高保真翻译"""
    try:
        res = translator_service.translate(
            text=req.text,
            target_lang=req.target_lang,
            source_lang=req.source_lang,
            terms=req.terms,
            max_new_tokens=req.max_new_tokens or 512
        )
        return make_response(data=res)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/translate/batch", summary="批量文本智能翻译 (Hy-MT2-1.8B)")
def api_batch_translate(req: BatchTranslateRequest):
    """批量翻译多个短文本 (如项目列表摘要、标题等)"""
    try:
        res = translator_service.batch_translate(
            texts=req.texts,
            target_lang=req.target_lang,
            terms=req.terms,
            max_new_tokens=req.max_new_tokens or 1024
        )
        return make_response(data={"items": res, "total": len(res)})
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/translate/status", summary="查询翻译模型与显存运行时状态")
def api_translate_status():
    """获取翻译模型加载状态、当前加速设备 (RTX 4060 GPU) 与显存使用详情"""
    return make_response(data=translator_service.get_status())

@app.get("/api/health", summary="健康检查接口")
def api_health():
    return {"status": "ok"}

@app.get("/v1/models", summary="兼容OpenAI模型的列表探针接口")
def api_v1_models():
    return {"object": "list", "data": []}

@app.post("/api/translate/preload", summary="预热加载翻译模型至GPU显存")
def api_translate_preload():
    """手动预热加载 Hy-MT2-1.8B 模型进入显存"""
    success = translator_service.load_model()
    return make_response(
        data=translator_service.get_status(),
        message="模型加载成功" if success else "模型加载失败"
    )







# ==========================================
# 真实A股与多市场股票行情路由
# ==========================================
import stock_service

@app.get("/api/stocks/a-share/catalog", summary="沪深京 A 股目录")
def api_a_share_catalog():
    try:
        return make_response(data=stock_service.get_a_share_catalog())
    except (OSError, ValueError, KeyError, TypeError):
        stock_service.logger.warning("获取 A 股目录失败", exc_info=True)
        raise HTTPException(status_code=502, detail="A 股目录暂不可用")


@app.get("/api/stocks/a-share/classification/{ticker}", summary="A 股所属板块和概念")
def api_a_share_classification(ticker: str):
    code, _, exchange = ticker.partition(".")
    if len(code) != 6 or not code.isascii() or not code.isdecimal() or exchange not in ("SH", "SZ", "BJ"):
        raise HTTPException(status_code=400, detail="无效的 A 股代码")
    try:
        return make_response(data=stock_service.get_a_share_classification(ticker))
    except (OSError, ValueError, KeyError, TypeError):
        stock_service.logger.warning("获取 %s 的板块概念失败", ticker, exc_info=True)
        raise HTTPException(status_code=502, detail="板块概念暂不可用")

@app.get("/api/stocks/search", summary="搜索匹配真实股票标的")
def api_search_stocks(q: str = Query(..., description="股票代码、拼音或中文简称")):
    """搜索A股/港美股标的，返回智能联想匹配建议"""
    try:
        results = stock_service.search_stocks(q)
        return make_response(data=results)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/stocks/quotes", summary="批量获取股票实时行情")
def api_get_stock_quotes(codes: str = Query(..., description="逗号分隔的股票代码，如 600519,300750,000001")):
    """批量获取A股等标的的实时行情（最新价、涨跌幅、市值、PE等）"""
    try:
        code_list = [c.strip() for c in codes.split(",") if c.strip()]
        quotes = stock_service.get_stock_quotes(code_list)
        return make_response(data=quotes)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/stocks/quote/{code}", summary="获取单只股票实时行情")
def api_get_single_stock_quote(code: str):
    """获取单只股票的实时详细行情"""
    try:
        quotes = stock_service.get_stock_quotes([code])
        if not quotes:
            return make_response(data=None, message="未找到该股票行情", code=404)
        return make_response(data=quotes[0])
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
