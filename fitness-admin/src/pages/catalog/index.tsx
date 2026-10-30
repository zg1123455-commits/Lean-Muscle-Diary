// 资料库：动作库、食物库共用一个页面（kind 区分）。搜索、按分类筛选、上下架、编辑、JSON 批量导入（按编码覆盖）
import { useEffect, useState } from 'react';
import { Button, Form, Image, Input, InputNumber, Modal, Popconfirm, Select, Space, Switch, Table, Typography, message } from 'antd';
import { deleteCatalog, importCatalog, pageCatalog, saveCatalog } from '../../api/catalog';
import type { CatalogForm, CatalogItem, CatalogKind, PageResult } from '../../types';

/** 与后端 CatalogKind 一致 */
const CATEGORIES: Record<CatalogKind, string[]> = {
  exercise: ['胸', '背', '肩', '腿', '臂', '核心'],
  food: ['主食', '肉类', '水产', '蛋奶', '豆制品', '蔬菜', '水果', '坚果', '饮品', '零食调味']
};
const EQUIPS: [string, string][] = [['barbell', '杠铃'], ['smith', '史密斯'], ['dumbbell', '哑铃'], ['machine', '器械'], ['cable', '绳索'], ['body', '自重']];
const NUTRIENTS: [string, string, number][] = [['kcal', '热量 kcal', 900], ['protein', '蛋白质 g', 100], ['fat', '脂肪 g', 100], ['carb', '碳水 g', 100], ['fiber', '膳食纤维 g', 100]];
const LABEL: Record<CatalogKind, string> = { exercise: '动作', food: '食物' };

/** 多行文本 ↔ 列表 */
const toLines = (a?: string[]) => (a || []).join('\n');
const fromLines = (t?: string) => String(t || '').split('\n').map(x => x.trim()).filter(Boolean);
/** 份量：每行「单位 克数」，如「碗 200」 */
const unitsToText = (u?: { u: string; g: number }[]) => (u || []).map(x => `${x.u} ${x.g}`).join('\n');
const unitsFromText = (t?: string) => fromLines(t).map(l => { const m = /^(.+?)\s+([\d.]+)$/.exec(l); return m ? { u: m[1], g: Number(m[2]) } : { u: l, g: 0 }; });

/** 表单值 ↔ 接口数据（data 里的列表在表单里是多行文本） */
function toForm(kind: CatalogKind, x: CatalogItem | null) {
  const d = x?.data || {}, base = { code: x?.code, name: x?.name, category: x?.category, enabled: x ? x.enabled : true, sort: x?.sort ?? 0, aliases: d.aliases || [] };
  return kind === 'exercise'
    ? { ...base, primary: d.primary || [], secondary: d.secondary || [], equip: d.equip, level: d.level || '新手', big: !!d.big, steps: toLines(d.steps), tips: toLines(d.tips), images: toLines(d.images) }
    : { ...base, ...(d.per100 || {}), units: unitsToText(d.units) };
}
function fromForm(kind: CatalogKind, v: Record<string, any>, id?: string): CatalogForm {
  const data = kind === 'exercise'
    ? { aliases: v.aliases, primary: v.primary, secondary: v.secondary, equip: v.equip, level: v.level, big: v.big, steps: fromLines(v.steps), tips: fromLines(v.tips), images: fromLines(v.images) }
    : { aliases: v.aliases, per100: Object.fromEntries(NUTRIENTS.map(([k]) => [k, v[k] ?? 0])), units: unitsFromText(v.units) };
  return { id, code: v.code, name: v.name, category: v.category, enabled: v.enabled, sort: v.sort || 0, data };
}

/** 导入的每一条可以是 {code,name,category,data:{…}}，也可以把 data 的字段直接平铺在外层 */
function normalizeImport(raw: unknown): CatalogForm[] {
  if (!Array.isArray(raw)) throw new Error('要是一个 JSON 数组');
  return raw.map((x: any) => {
    const { id, code, name, category, enabled, sort, data, ...rest } = x || {};
    return { code, name, category, enabled: enabled ?? true, sort: sort ?? 0, data: data || rest };
  });
}

export default function CatalogPage({ kind }: { kind: CatalogKind }) {
  const [data, setData] = useState<PageResult<CatalogItem>>({ total: 0, list: [] });
  const [q, setQ] = useState({ q: '', category: '', page: 1 });
  const [editing, setEditing] = useState<CatalogItem | null | undefined>(undefined);
  const [importText, setImportText] = useState<string | null>(null);
  const [form] = Form.useForm();
  const label = LABEL[kind];

  const load = () => pageCatalog(kind, { ...q, size: 50 }).then(setData);
  useEffect(() => { load(); }, [kind, q]);

  const open = (x: CatalogItem | null) => { setEditing(x); form.resetFields(); form.setFieldsValue(toForm(kind, x)); };
  const onSave = async () => {
    const v = await form.validateFields();
    await saveCatalog(kind, fromForm(kind, v, editing?.id));
    message.success('已保存，小程序下次打开时更新');
    setEditing(undefined);
    load();
  };
  const toggle = (x: CatalogItem, enabled: boolean) => saveCatalog(kind, { ...x, enabled }).then(load);
  const onImport = async () => {
    let list: CatalogForm[];
    try { list = normalizeImport(JSON.parse(importText || '')); } catch (e) { message.error('JSON 格式不对：' + (e as Error).message); return; }
    const r = await importCatalog(kind, list);
    message.success(`导入完成：新增 ${r.added} 条，更新 ${r.updated} 条`);
    setImportText(null);
    load();
  };

  return (
    <>
      <Space style={{ marginBottom: 16 }} wrap>
        <Input.Search placeholder="名称 / 编码 / 别名" allowClear onSearch={v => setQ({ ...q, q: v, page: 1 })} style={{ width: 220 }} />
        <Select placeholder="全部分类" allowClear style={{ width: 120 }} value={q.category || undefined} onChange={v => setQ({ ...q, category: v || '', page: 1 })}
          options={CATEGORIES[kind].map(c => ({ value: c, label: c }))} />
        <Button type="primary" onClick={() => open(null)}>+ 新增{label}</Button>
        <Button onClick={() => setImportText('')}>批量导入</Button>
      </Space>
      <Table<CatalogItem>
        rowKey="id"
        dataSource={data.list}
        pagination={{ total: data.total, current: q.page, pageSize: 50, onChange: page => setQ({ ...q, page }) }}
        columns={[
          ...(kind === 'exercise' ? [{ title: '配图', width: 90, render: (_: unknown, x: CatalogItem) => (x.data.images?.[0] ? <Image src={x.data.images[0]} width={72} /> : '—') }] : []),
          { title: '名称', render: (_, x) => <><b>{x.name}</b><div style={{ color: '#999', fontSize: 12 }}>{x.code}</div></> },
          { title: '分类', dataIndex: 'category', width: 90 },
          kind === 'exercise'
            ? { title: '器械 · 难度', render: (_, x) => `${(EQUIPS.find(e => e[0] === x.data.equip) || [, x.data.equip])[1]} · ${x.data.level}${x.data.big ? ' · 大动作' : ''}` }
            : { title: '每 100 克', render: (_, x) => { const p = x.data.per100 || {}; return `${p.kcal} kcal · 蛋白 ${p.protein} · 脂肪 ${p.fat} · 碳水 ${p.carb} · 纤维 ${p.fiber}`; } },
          { title: '排序', dataIndex: 'sort', width: 70 },
          { title: '上架', width: 80, render: (_, x) => <Switch size="small" checked={x.enabled} onChange={v => toggle(x, v)} /> },
          {
            title: '操作', width: 120,
            render: (_, x) => (
              <Space>
                <a onClick={() => open(x)}>编辑</a>
                <Popconfirm title={`删除「${x.name}」？`} description="下架就能让小程序看不到，删除不能恢复" onConfirm={() => deleteCatalog(kind, x.id).then(load)}><a>删除</a></Popconfirm>
              </Space>
            )
          }
        ]}
      />
      {kind === 'exercise' && (
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          内置动作的步骤参考 exercises-dataset（MIT 许可，© 2026 Hasan Emir Yıldırım）的中文说明改写；配图来自 free-exercise-db（Unlicense，公共领域）。新增动作的配图请使用有权使用的图片。
        </Typography.Paragraph>
      )}
      {kind === 'food' && (
        <Typography.Paragraph type="secondary" style={{ fontSize: 12 }}>
          内置食物的营养数据参考美国农业部 FoodData Central（公共领域）。导入其他来源的数据前请确认有使用授权。
        </Typography.Paragraph>
      )}

      <Modal open={editing !== undefined} title={editing ? `编辑${label}` : `新增${label}`} onOk={onSave} onCancel={() => setEditing(undefined)} forceRender width={720}>
        <Form form={form} layout="vertical">
          <Space style={{ display: 'flex' }} align="start">
            <Form.Item name="name" label="名称" rules={[{ required: true, max: 16 }]}><Input style={{ width: 180 }} /></Form.Item>
            <Form.Item name="code" label="编码（小写字母、数字、短横线）" rules={[{ required: true, pattern: /^[a-z0-9][a-z0-9-]{1,47}$/, message: '2–48 位小写字母、数字、短横线' }]}><Input style={{ width: 240 }} /></Form.Item>
            <Form.Item name="category" label="分类" rules={[{ required: true }]}><Select style={{ width: 120 }} options={CATEGORIES[kind].map(c => ({ value: c, label: c }))} /></Form.Item>
          </Space>
          <Form.Item name="aliases" label="别名（搜索用，回车添加）"><Select mode="tags" open={false} /></Form.Item>
          {kind === 'exercise' ? (
            <>
              <Space style={{ display: 'flex' }} align="start" wrap>
                <Form.Item name="equip" label="器械" rules={[{ required: true }]}><Select style={{ width: 120 }} options={EQUIPS.map(([value, label]) => ({ value, label }))} /></Form.Item>
                <Form.Item name="level" label="难度"><Select style={{ width: 100 }} options={['新手', '进阶'].map(v => ({ value: v, label: v }))} /></Form.Item>
                <Form.Item name="big" label="大动作（默认 4–6 次、必练）" valuePropName="checked"><Switch /></Form.Item>
              </Space>
              <Form.Item name="primary" label="主要肌群（回车添加）" rules={[{ required: true }]}><Select mode="tags" open={false} /></Form.Item>
              <Form.Item name="secondary" label="次要肌群"><Select mode="tags" open={false} /></Form.Item>
              <Form.Item name="steps" label="步骤（每行一步，1–8 步，每步最多 120 字）" rules={[{ required: true }]}><Input.TextArea rows={5} /></Form.Item>
              <Form.Item name="tips" label="要点 / 常见错误（每行一条，最多 6 条）"><Input.TextArea rows={3} /></Form.Item>
              <Form.Item name="images" label="配图地址（每行一个 https 地址，最多 4 张，小程序里交替播放）"><Input.TextArea rows={2} /></Form.Item>
            </>
          ) : (
            <>
              <Space wrap>
                {NUTRIENTS.map(([k, l, max]) => (
                  <Form.Item key={k} name={k} label={`${l}（每 100 克）`} rules={k === 'kcal' ? [{ required: true }] : []}><InputNumber min={0} max={max} step={0.1} style={{ width: 130 }} /></Form.Item>
                ))}
              </Space>
              <Form.Item name="units" label="常用份量（每行「单位 克数」，如「碗 200」「个 50」，最多 5 个）"><Input.TextArea rows={3} /></Form.Item>
            </>
          )}
          <Space>
            <Form.Item name="sort" label="排序（小的在前）"><InputNumber min={0} max={99999} /></Form.Item>
            <Form.Item name="enabled" label="上架" valuePropName="checked"><Switch /></Form.Item>
          </Space>
        </Form>
      </Modal>

      <Modal open={importText !== null} title={`批量导入${label}`} onOk={onImport} onCancel={() => setImportText(null)} width={720} okText="导入">
        <Typography.Paragraph type="secondary">
          粘贴 JSON 数组。每条至少有 code、name、category，其余字段放在 data 里或直接平铺。编码已存在的会被覆盖；任何一条校验不通过，整批都不导入。
        </Typography.Paragraph>
        <Input.TextArea rows={14} value={importText || ''} onChange={e => setImportText(e.target.value)}
          placeholder={kind === 'food' ? '[{"code":"rice","name":"米饭","category":"主食","per100":{"kcal":116,"protein":2.6,"fat":0.3,"carb":25.9,"fiber":0.3},"units":[{"u":"碗","g":200}]}]' : '[{"code":"push-up","name":"俯卧撑","category":"胸","equip":"body","level":"新手","primary":["胸大肌"],"steps":["…"]}]'} />
      </Modal>
    </>
  );
}
