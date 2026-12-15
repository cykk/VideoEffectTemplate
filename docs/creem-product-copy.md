# Creem 商品文案（与 Pricing 页对齐）

本文档供在 [Creem](https://creem.io) 后台创建商品时填写 **Name**、**Description** 使用。价格与积分以 [`packages/shared/src/lib/products/config.ts`](../packages/shared/src/lib/products/config.ts) 为准；权益表述与 Pricing 页 [`en.json`](../packages/shared/src/i18n/locales/en.json) 一致。

创建完成后，将 Creem 返回的 Product ID 写入环境变量：

- 订阅：`CREEM_SUBSCRIPTIONS`（key = 内部 `productId`，如 `tier5:monthly`）
- 积分包：`CREEM_PACKS`（key = `credit_pack_500:free` 等，见下文）

### Name 命名策略（方案 B）

- 商品 **Name 不写 Reeloop**，也不写账单周期（月付 / 年付在 Creem 商品里用 **Subscription interval** 区分，月付与年付各建一个商品，Name 可同为 `Basic Plan` 等）。
- 品牌依赖 Creem **商户名 / 账单描述（statement descriptor）** 显示为 Reeloop（或用户可识别的字样）。上线前请在 Creem 后台确认测试单在银行卡账单上的展示。

---

## 一、订阅商品（6 个）

在 Creem 中分别创建 **月付订阅** 与 **年付订阅**，价格与账单周期按表格设置。

| 内部 ID | 账单周期 | 价格 (USD) | 每月到账积分 |
|---------|----------|------------|--------------|
| `tier4:monthly` | Monthly | $15 | 300 |
| `tier4:yearly` | Yearly | $144 | 300（按年付，每月发放） |
| `tier5:monthly` | Monthly | $29 | 800 |
| `tier5:yearly` | Yearly | $276 | 800（按年付，每月发放） |
| `tier6:monthly` | Monthly | $59 | 2,000 |
| `tier6:yearly` | Yearly | $540 | 2,000（按年付，每月发放） |

### Basic — Monthly（`tier4:monthly`）

- **Name:** `Basic Plan`
- **Description:**

```text
300 credits every month for AI video creation.

- Up to 60 videos per month
- Access to all models
- Cancel anytime from your account settings
```

### Basic — Yearly（`tier4:yearly`）

- **Name:** `Basic Plan`
- **Description:**

```text
300 credits every month, billed once per year ($144/year).

- Up to 60 videos per month
- Access to all models
- Cancel anytime; plan stays active through the current billing period
```

### Pro — Monthly（`tier5:monthly`）

- **Name:** `Pro Plan`
- **Description:**

```text
800 credits every month for regular AI video workflows.

- Up to 160 videos per month
- Access to all models
- Cancel anytime from your account settings
```

### Pro — Yearly（`tier5:yearly`）

- **Name:** `Pro Plan`
- **Description:**

```text
800 credits every month, billed once per year ($276/year).

- Up to 160 videos per month
- Access to all models
- Cancel anytime; plan stays active through the current billing period
```

### Ultra — Monthly（`tier6:monthly`）

- **Name:** `Ultra Plan`
- **Description:**

```text
2,000 credits every month for high-volume AI video creation.

- Up to 400 videos per month
- Access to all models
- Cancel anytime from your account settings
```

### Ultra — Yearly（`tier6:yearly`）

- **Name:** `Ultra Plan`
- **Description:**

```text
2,000 credits every month, billed once per year ($540/year).

- Up to 400 videos per month
- Access to all models
- Cancel anytime; plan stays active through the current billing period
```

---

## 二、一次性积分包（9 个 Creem 商品）

Pricing 页展示三档：**500 / 2,000 / 5,000 credits**。结账时按用户是否订阅使用不同价格，需在 Creem 为每个价位各建一个 **one-time** 商品。

| 内部 key | 积分 | 价格 (USD) | 适用用户 |
|----------|------|------------|----------|
| `credit_pack_500:free` | 500 | $39 | 无订阅 |
| `credit_pack_500:monthly_subscriber` | 500 | $31 | 任意月付订阅 |
| `credit_pack_500:yearly_subscriber` | 500 | $31 | 任意年付订阅 |
| `credit_pack_2000:free` | 2,000 | $139 | 无订阅 |
| `credit_pack_2000:monthly_subscriber` | 2,000 | $111 | 任意月付订阅 |
| `credit_pack_2000:yearly_subscriber` | 2,000 | $111 | 任意年付订阅 |
| `credit_pack_5000:free` | 5,000 | $319 | 无订阅 |
| `credit_pack_5000:monthly_subscriber` | 5,000 | $255 | 任意月付订阅 |
| `credit_pack_5000:yearly_subscriber` | 5,000 | $255 | 任意年付订阅 |

同一积分档可共用下方 **Name / Description**；仅 **Price** 按上表区分。若 Creem 不允许同一文案多商品，可在 Name 末尾加 `(Subscriber price)` 仅用于订阅价那一行商品。

### 500 credits

- **Name:** `500 Credits`（订阅价商品可加：`500 Credits (Subscriber price)`）
- **Description:**

```text
One-time credit pack for AI video jobs.

- Credits do not expire
- Up to 100 videos from this pack
- Access to all models
```

### 2,000 credits

- **Name:** `2,000 Credits`（订阅价商品可加：`2,000 Credits (Subscriber price)`）
- **Description:**

```text
One-time credit pack for AI video jobs.

- Credits do not expire
- Up to 400 videos from this pack
- Access to all models
```

### 5,000 credits

- **Name:** `5,000 Credits`（订阅价商品可加：`5,000 Credits (Subscriber price)`）
- **Description:**

```text
One-time credit pack for AI video jobs.

- Credits do not expire
- Up to 1,000 videos from this pack
- Access to all models
```

---

## 三、文案与页面对照说明

| 项目 | 说明 |
|------|------|
| 视频数量 | 按 5 credits / 视频，与 Pricing 权益一致（订阅为「每月上限」，积分包为「本包总量上限」）。 |
| 「Access to all models」 | 与站内三档订阅 / 积分包权益一致。 |
| 订阅 Description | 强调 **每月积分**、**可取消**；年付商品注明 **按年账单价**。 |
| 积分包 | 强调 **一次性**、**不过期**；不重复写 “added to your account”（结账成功后再入账即可）。 |
| Creem Markdown | Description 支持 Markdown；上表使用简单列表，可按后台预览微调。 |
| Name（方案 B） | 不带品牌、不带 Monthly/Yearly；周期由 Creem 订阅设置与 Description 说明。请确认账单商户描述含 Reeloop。 |

---

## 四、环境变量示例（创建商品后填写）

```json
// CREEM_SUBSCRIPTIONS
{
  "tier4:monthly": "<creem_product_id>",
  "tier4:yearly": "<creem_product_id>",
  "tier5:monthly": "<creem_product_id>",
  "tier5:yearly": "<creem_product_id>",
  "tier6:monthly": "<creem_product_id>",
  "tier6:yearly": "<creem_product_id>"
}
```

```json
// CREEM_PACKS（每个 key 一个 Creem one-time 商品 + 对应标价）
{
  "credit_pack_500:free": "<creem_product_id>",
  "credit_pack_500:monthly_subscriber": "<creem_product_id>",
  "credit_pack_500:yearly_subscriber": "<creem_product_id>",
  "credit_pack_2000:free": "<creem_product_id>",
  "credit_pack_2000:monthly_subscriber": "<creem_product_id>",
  "credit_pack_2000:yearly_subscriber": "<creem_product_id>",
  "credit_pack_5000:free": "<creem_product_id>",
  "credit_pack_5000:monthly_subscriber": "<creem_product_id>",
  "credit_pack_5000:yearly_subscriber": "<creem_product_id>"
}
```

---

## 五、可选：更短的 Description（结账侧栏空间有限时）

若 Creem 结账页展示区域较窄，可使用单行版：

| 商品类型 | 短 Description 模板 |
|----------|---------------------|
| Basic Monthly | `300 credits/month · up to 60 videos · all models · cancel anytime` |
| Pro Monthly | `800 credits/month · up to 160 videos · all models · cancel anytime` |
| Ultra Monthly | `2,000 credits/month · up to 400 videos · all models · cancel anytime` |
| Basic Yearly | `300 credits/month, $144/year · up to 60 videos · all models` |
| Pro Yearly | `800 credits/month, $276/year · up to 160 videos · all models` |
| Ultra Yearly | `2,000 credits/month, $540/year · up to 400 videos · all models` |
| 500 pack | `500 credits, never expire · up to 100 videos · all models` |
| 2,000 pack | `2,000 credits, never expire · up to 400 videos · all models` |
| 5,000 pack | `5,000 credits, never expire · up to 1,000 videos · all models` |

---

*文档生成依据：当前 `reeloop` 仓库 Pricing 配置与英文站内文案。价格变更时请同步修改 Creem 商品与 `config.ts`。*