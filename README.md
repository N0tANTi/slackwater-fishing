# Slackwater Fishing · 雪汀冬钓

在开水与岸冰相接的浅湾划船。松枝和白桦上落了雪，穿靛蓝绗缝棉袄、戴红绒帽的渔夫和会游泳的小赤柴结伴，在白昼与薄暮间钓三种冷水鱼。模型、水面、原创器乐和交互音效均由本仓库程序化生成。

## 启动冬季版

Windows 10/11 x64，支持 DirectX 12 或 Vulkan。安装 Blender 5.2 后双击 **play.cmd**。启动器会校验并准备 RAEA 0.1.9、生成模型和声音，后续复用本地缓存。自定义 Blender 路径可用：

```powershell
.\tools\run.ps1 -Blender 'D:\Tools\Blender\blender.exe'
```

## 操作和鱼种

| 按键 | 操作 |
| --- | --- |
| ↑ ↓ 或 W / S | 划船前进、后退 |
| ← → 或 A / D | 转向 |
| 空格 | 按住蓄力，松开抛竿。浮漂下沉后再按住收线 |
| X | 提前收线 |
| J / Tab | 展开或收起本次鱼获图鉴 |
| H | 显示或收起操作说明 |

蓄力时屏幕会显示当前投距。近投可遇到银白细长的**西太公鱼**，漂头短促连点；中投是身侧有椭圆斑的**山女鳟**；远投是背部散着淡色圆点的**白点红点鲑**，下漂较沉，收线稍慢。投距与鱼种是本作的玩法设定。浮漂预览和实际落点共用计算，会在岸冰前停下。图鉴记录本次游玩的尾数与最大尺寸。

抛竿时，渔夫先收肩蓄力，再挥竿放线。浮漂带着短子线和金属小饵沿弧线飞出，入水后短暂下沉回弹。赤柴把侧腹浸在水中，两只前爪交替入水，在各自的入水点留下短涟漪。听到落水声后，它会先转头，再慢慢调整泳向。银色公鱼成群穿行，红点鲑沿弯道巡游，山女鳟加速后滑行。

## 重建与验证

```powershell
.\tools\run.ps1 -PrepareOnly
node --experimental-strip-types tests/game.test.mjs
.\play.cmd -Demo
New-Item -ItemType Directory -Force output/winter/shoal | Out-Null
.\.local\raea\bin\raea.exe scene stage demo.tsx
.\.local\raea\bin\raea.exe render demo.tsx -o output/winter/shoal/native.mp4 --quality high
ffmpeg -i output/winter/shoal/native.mp4 -c:v copy -af "afade=t=out:st=37.1:d=0.9" -c:a aac -b:a 192k -movflags +faststart output/winter/shoal/Winter-Inlet-v4.mp4
```

成片的 AAC 音轨用本机 FFmpeg 转换。逻辑测试使用 Node 24。交互入口是 `game.tsx`，三鱼获演示是 `demo.tsx`（1920×1080、60 fps、2280 帧、38 秒）。试玩按每秒 30 个固定步长更新。演示从同一回放采样船、双手和镜头的中间姿态，按 60 fps 输出。`src/shoreline.json` 是 Blender 岸冰布景与游戏水域边界共用的坐标表。生成模型和音频在 `media/`，冬季视频与预览存放在本机 `output/winter/`。

## 致谢

游戏的视觉灵感来自 Shane（shinyobjectz）的《Slackwater》。[演示作品](https://media.raea.io/#slackwater) · [RAEA 引擎](https://github.com/shinyobjectz/raea) · [水面渲染指南](https://github.com/shinyobjectz/raea/blob/main/sdk/guides/craft/bevy/water.md)

冬季鱼种参考日本国家旅游局的[公鱼冬钓介绍](https://www.japan.travel/en/sports/snow/snow-travel/wakasagi-fishing/)与札幌市的[淡水鱼图鉴](https://www.city.sapporo.jp/kankyo/biodiversity/documents/minizukan05mizube.pdf)。
