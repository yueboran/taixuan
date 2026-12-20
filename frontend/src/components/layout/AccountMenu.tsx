import React,{useEffect,useRef,useState} from 'react';
import {ChevronRight,Settings,UserCircle,Sparkles,Smile,LifeBuoy,LogOut} from 'lucide-react';
import type {UserProfile} from '../../hooks/useAuth';
import './account-menu.css';
interface Props {currentUser?:UserProfile|null;collapsed:boolean;onNavigate:(tab:string)=>void;onLogout:()=>void}
export function AccountMenu({currentUser,collapsed,onNavigate,onLogout}:Props){
  const [open,setOpen]=useState(false);
  const root=useRef<HTMLDivElement>(null),trigger=useRef<HTMLButtonElement>(null),menu=useRef<HTMLDivElement>(null);
  const name=currentUser?.username || currentUser?.email?.split('@')[0] || 'Zenilma Zr';
  const initials=name.trim().split(/\s+/).map(p=>p[0]).slice(0,2).join('').toUpperCase() || 'ZZ';
  function close(restore=false){setOpen(false);if(restore)trigger.current?.focus();}
  function navigate(tab:string){close();onNavigate(tab);}
  useEffect(()=>{
    if(!open)return;
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')?.focus();
    const outside=(e:PointerEvent)=>{if(!root.current?.contains(e.target as Node))setOpen(false);};
    document.addEventListener('pointerdown',outside);
    return()=>document.removeEventListener('pointerdown',outside);
  },[open]);
  const avatar=<>{currentUser?.avatarUrl?<img src={currentUser.avatarUrl} alt=""/>:<span>{initials}</span>}</>;
  return <div className="account-menu-root" ref={root}>
    <button ref={trigger} type="button" className={`account-trigger ${collapsed?'is-collapsed':''}`} aria-label="打开账号菜单" aria-haspopup="menu" aria-expanded={open} aria-controls="account-popup-menu" onClick={()=>setOpen(v=>!v)} onKeyDown={e=>{if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();setOpen(true);}}}>
      <span className="account-avatar">{avatar}</span>{!collapsed&&<span className="account-identity"><strong>{name}</strong><span>Plus</span></span>}
    </button>
    {open&&<div className="account-popup" ref={menu} id="account-popup-menu" role="menu" aria-label="账号菜单" onKeyDown={e=>{
      if(e.key==='Escape'){e.preventDefault();close(true);return;}
      if(e.key==='Tab'){close();return;}
      const buttons=Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not(:disabled)') ?? []);
      const index=buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next=e.key==='ArrowDown'?(index+1)%buttons.length:e.key==='ArrowUp'?(index-1+buttons.length)%buttons.length:e.key==='Home'?0:e.key==='End'?buttons.length-1:-1;
      if(next>=0){e.preventDefault();buttons[next]?.focus();}
    }}>
      <button className="account-popup-identity" role="menuitem" tabIndex={-1} onClick={()=>navigate('profile')}><span className="account-avatar">{avatar}</span><span className="account-identity"><strong>{name}</strong><span>Plus</span></span><ChevronRight size={17}/></button>
      <div className="account-divider" role="separator"/>
      <button role="menuitem" tabIndex={-1} disabled title="当前本地版本尚未接入付费订阅"><Sparkles size={21}/><span>升级订阅套餐</span><small>暂未开放</small></button>
      <button role="menuitem" tabIndex={-1} onClick={()=>navigate('settings-personalization')}><Smile size={21}/><span>个性化</span></button>
      <button role="menuitem" tabIndex={-1} onClick={()=>navigate('profile')}><UserCircle size={21}/><span>个人资料</span></button>
      <button role="menuitem" tabIndex={-1} onClick={()=>navigate('settings')}><Settings size={21}/><span>设置</span></button>
      <div className="account-divider" role="separator"/>
      <button role="menuitem" tabIndex={-1} onClick={()=>navigate('settings-help')}><LifeBuoy size={21}/><span>帮助</span><ChevronRight size={16}/></button>
      <button role="menuitem" tabIndex={-1} onClick={()=>{close();onLogout();}}><LogOut size={21}/><span>退出登录</span></button>
    </div>}
  </div>;
}
