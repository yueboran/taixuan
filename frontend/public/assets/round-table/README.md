# AI 圆桌骑士 · 透明逐帧动画组件

基于用户提供的原始骑士 PNG。全部静态状态、逐帧动画均保持原骑士造型不变；视觉特效以透明图层叠加。背景为透明。

## 目录
- `states/normal.png` 默认静态
- `states/hover.png` 悬停静态
- `states/selected.png` 选中态静态
- `states/executing.png` 执行态静态
- `frames/{idle,activation,selected,executing}/` 每帧单独透明 PNG（640×640）
- `animations/*.webp` 动态 WebP；`*.gif` 兼容预览（不保证渐变透明质量）
- `sprites/*_strip_240.png` 横向 PNG 序列图（每格 240×240）
- `metadata.json` 标注 Logo 贴图位和动画时长
- `预览组件.html` 可切换动画、测试 Logo 的独立 HTML 演示

## 设计说明
人物脸部保持空白，可由前端以绝对定位覆盖 Logo。选中时增加蓝紫色光环与底部法阵，未添加任何方框。

## 直接使用
```html
<div class="knight"><img src="animations/selected.webp"><img class="logo" src="your-ai-logo.svg"></div>
<style>
.knight{position:relative;width:256px;aspect-ratio:1;}
.knight>img:first-child{width:100%;height:100%;} 
.knight .logo{position:absolute;left:50%;top:30.2%;width:16.9%;height:16.9%;transform:translate(-50%,-50%);object-fit:contain;}
</style>
```

说明：本套帧动画属于基于原 PNG 的程序化轻动效，不是重新绘制人物不同姿势的骨骼动画。若需要人物挥剑、抬手等动作，需分层重绘或做骨骼绑定。
