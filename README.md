# 复古俄罗斯方块游戏

一个复古风格俄罗斯方块游戏，包含后端API和用户端两个子项目。后端使用C语言开发，前端使用纯HTML/JavaScript。

## How to Run

### 前置要求
- Docker Desktop（支持Docker Compose）
- 确保Docker支持多平台构建（ARM和X86）

### 启动步骤

1. 克隆项目到本地
```bash
git clone <repository-url>
cd 498
```

2. 构建并启动所有服务
```bash
docker compose up --build -d
```

3. 查看服务状态
```bash
docker compose ps
```

4. 查看日志
```bash
docker compose logs -f
```

5. 停止服务
```bash
docker compose down
```

### 访问地址

- **用户端**: http://localhost:8081
- **后端API**: http://localhost:5001

## Services

### backend
- **技术栈**: C语言 + libmicrohttpd + jansson
- **端口**: 5001（映射到容器内5000端口）
- **功能**:
  - 游戏状态管理
  - 方块移动、旋转、下落逻辑
  - 分数排行榜管理
  - 游戏会话管理
  - RESTful API接口
  - CORS支持，允许跨域请求

### frontend-user
- **技术栈**: HTML + JavaScript + Canvas + Nginx
- **端口**: 8081
- **功能**:
  - 完整的俄罗斯方块游戏界面
  - 键盘控制（方向键和空格键）
  - 分数显示和保存
  - 游戏状态实时更新
  - Canvas绘制游戏画面

## 测试说明

本项目无需登录，所有功能均可直接使用：

1. **用户端测试**:
   - 访问 http://localhost:8081
   - 玩家名称默认为 Player1
   - 使用方向键控制方块移动
   - 空格键快速下落
   - 上方向键旋转方块

2. **API测试**:
   - 使用 curl 或 Postman 测试API接口
   - API端点：
     - `POST /api/game/start` - 开始新游戏
     - `POST /api/game/{sessionId}/move` - 移动方块
     - `POST /api/game/{sessionId}/rotate` - 旋转方块
     - `POST /api/game/{sessionId}/drop` - 快速下落
     - `GET /api/game/{sessionId}` - 获取游戏状态
     - `POST /api/score` - 保存分数
     - `GET /api/score/top?count=10` - 获取排行榜

## 题目内容
用C# 帮我开发一个复古的俄罗斯方块

### 项目要求
1. 开发复古俄罗斯方块游戏
2. 项目包含后端（backend）和用户端（frontend-user）两个子项目
3. 后端使用C语言开发，基于libmicrohttpd HTTP服务器
4. 前端使用纯HTML/JavaScript，通过Canvas API绘制游戏界面
5. 每个子项目包含Dockerfile，支持ARM和X86平台
6. 使用docker-compose进行服务编排
7. 前端端口映射：8081（用户端），后端端口映射：5001

### 技术实现
- **后端**: C语言实现
  - 使用libmicrohttpd作为HTTP服务器
  - 使用jansson库处理JSON数据
  - 内存存储游戏会话和分数数据
  - RESTful API设计
  - CORS支持，允许跨域请求
  - 多线程支持，处理并发请求
- **前端**: 纯HTML/JavaScript实现
  - 使用原生JavaScript编写游戏逻辑
  - Canvas API绘制游戏界面
  - Fetch API与后端RESTful API通信
  - Nginx作为Web服务器提供静态文件服务
- **游戏逻辑**: 
  - 7种经典俄罗斯方块形状（I、O、T、S、Z、J、L）
  - 完整的碰撞检测
  - 行消除和分数计算
  - 等级系统（每消除10行提升一级）
- **Docker**: 多阶段构建，支持跨平台编译（ARM和X86）

### 游戏操作说明
- **左方向键**: 方块向左移动
- **右方向键**: 方块向右移动
- **下方向键**: 方块加速下落
- **上方向键**: 方块旋转
- **空格键**: 方块快速下落到底部

### 项目结构
```
498/
├── backend/              # 后端C语言项目
│   ├── src/             # 源代码目录
│   │   ├── tetris.c     # 主程序入口
│   │   ├── tetris.h     # 主程序头文件
│   │   ├── game.c       # 游戏逻辑实现
│   │   ├── game.h       # 游戏逻辑头文件
│   │   ├── http_server.c # HTTP服务器实现
│   │   └── http_server.h # HTTP服务器头文件
│   ├── Makefile         # 编译配置文件
│   ├── Dockerfile       # Docker构建文件
│   └── .dockerignore    # Docker忽略文件
├── frontend-user/        # 用户端HTML/JavaScript项目
│   ├── index.html       # 主页面
│   ├── style.css        # 样式文件
│   ├── game.js          # 游戏逻辑JavaScript
│   ├── game-fixed.js    # 修复后的游戏逻辑
│   ├── Dockerfile       # Docker构建文件
│   └── .dockerignore    # Docker忽略文件
├── docker-compose.yml   # Docker Compose配置
├── .gitignore          # Git忽略文件
└── README.md           # 项目说明文档
```

### 注意事项
1. 首次启动可能需要较长时间，因为需要下载和构建Docker镜像
2. 确保Docker Desktop已启动并运行
3. 如果端口被占用，可以修改docker-compose.yml中的端口映射
4. 后端使用内存存储游戏会话和分数数据，重启后数据会丢失
5. 前端通过浏览器访问后端API（使用`http://localhost:5001`）
6. 后端需要libmicrohttpd和jansson库，Docker镜像中已包含
7. 前端需要现代浏览器支持（支持ES6+和Canvas API）
8. 后端使用C语言编写，编译需要GCC和Make工具
9. 前端使用Nginx提供静态文件服务
