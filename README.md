# 小芽时光 · shedule

家庭成长手记，用来记录孩子的日常变化、每周家庭计划和周末出游。服务端以登录账号区分家庭，同一账号可跨设备使用。

## 后端

- `server/index.js` 提供 Cloudflare Worker 接口。私有站点网关负责登录，服务端只采用网关验证的用户 ID。
- `drizzle/` 存放顺序执行的 D1 数据库迁移。D1 绑定为 `DB`，私有 R2 存储桶绑定为 `BUCKET`。
- 每次更新或删除都校验记录版本。两台设备同时修改同一条记录时，稍后提交的一方会收到 HTTP 409，需刷新核对。
- 记录与照片响应均使用 `Cache-Control: private, no-store`。照片按账号和记录校验权限，存储桶无需开放公共访问。

| 接口 | 用途 |
| --- | --- |
| GET /api/diary | 读取当前账号的资料和记录 |
| PUT /api/profile | 新建或修改孩子昵称、出生日期 |
| PUT /api/entries/:id | 保存成长、计划或打卡记录，包括照片 |
| DELETE /api/entries/:id | 删除记录和关联照片 |
| GET /api/photos/:id/:key | 读取当前账号有权查看的照片 |

线上必须使用可信登录网关，并确保它移除外部传入的同名身份头，再注入已验证的 `oai-authenticated-user-id`。请勿将 Worker 直接开放到公网。
