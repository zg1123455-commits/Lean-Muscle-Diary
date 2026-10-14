import { useEffect, useState } from 'react';
import { Tabs, Table, Button, Modal, Form, Input, Select, Switch, Checkbox, Tag, message, Space } from 'antd';
import { get, post, put } from '../api/client';

export default function Admins() {
  const [admins, setAdmins] = useState<any[]>([]);
  const [roles, setRoles] = useState<any[]>([]);
  const [perms, setPerms] = useState<Record<string, string>>({});
  const [editA, setEditA] = useState<any | null>(null);
  const [editR, setEditR] = useState<any | null>(null);
  const [reset, setReset] = useState<any | null>(null);
  const [fa] = Form.useForm(), [fr] = Form.useForm(), [fp] = Form.useForm();
  const load = () => { get<any[]>('/system/admins').then(setAdmins); get<any>('/system/roles').then(r => { setRoles(r.roles); setPerms(r.perms); }); };
  useEffect(() => { load(); }, []);
  const roleOpts = [{ value: 'super', label: '超级管理员' }, ...roles.map(r => ({ value: r.code, label: r.name }))];
  const saveA = async () => { const v = await fa.validateFields(); await (editA.id ? put(`/system/admins/${editA.id}`, v) : post('/system/admins', v)); message.success('已保存'); setEditA(null); load(); };
  const saveR = async () => { await put('/system/roles', await fr.validateFields()); setEditR(null); load(); };
  return <Tabs items={[
    { key: 'a', label: '管理员', children: <>
      <Button type="primary" style={{ marginBottom: 16 }} onClick={() => { setEditA({}); fa.setFieldsValue({ enabled: true, roles: [] }); }}>+ 新建管理员</Button>
      <Table rowKey="id" dataSource={admins} pagination={false} columns={[
        { title: '账号', dataIndex: 'username' }, { title: '名称', dataIndex: 'displayName' },
        { title: '角色', dataIndex: 'roles', render: (rs: string[]) => rs.map(r => <Tag key={r}>{roleOpts.find(o => o.value === r)?.label || r}</Tag>) },
        { title: '二次验证', dataIndex: 'totpEnabled', render: (t: boolean) => (t ? <Tag color="green">已开</Tag> : <Tag color="orange">未开</Tag>) },
        { title: '状态', dataIndex: 'enabled', render: (e: boolean) => (e ? '启用' : '停用') }, { title: '最近登录', render: (_: any, a: any) => `${a.lastLoginAt || ''} ${a.lastLoginIp || ''}` },
        { title: '操作', render: (_: any, a: any) => <Space><a onClick={() => { setEditA(a); fa.setFieldsValue(a); }}>编辑</a><a onClick={() => setReset(a)}>重置密码</a></Space> }
      ]} />
    </> },
    { key: 'r', label: '角色与权限', children: <>
      <Button type="primary" style={{ marginBottom: 16 }} onClick={() => { setEditR({}); fr.resetFields(); }}>+ 新建角色</Button>
      <Table rowKey="code" dataSource={roles} pagination={false} columns={[
        { title: '角色', render: (_: any, r: any) => `${r.name}（${r.code}）` },
        { title: '权限点', dataIndex: 'permissions', render: (ps: string[]) => ps.map(p => <Tag key={p}>{perms[p] || p}</Tag>) },
        { title: '操作', render: (_: any, r: any) => <a onClick={() => { setEditR(r); fr.setFieldsValue(r); }}>编辑</a> }
      ]} />
    </> }
  ]} tabBarExtraContent={<>
    <Modal open={!!editA} title={editA?.id ? '编辑管理员' : '新建管理员'} onOk={saveA} onCancel={() => setEditA(null)} destroyOnClose>
      <Form form={fa} layout="vertical">
        {!editA?.id && <Form.Item name="username" label="账号" rules={[{ required: true, pattern: /^[a-zA-Z][a-zA-Z0-9_]{2,31}$/ }]}><Input /></Form.Item>}
        <Form.Item name="displayName" label="名称"><Input /></Form.Item>
        {!editA?.id && <Form.Item name="password" label="初始密码（至少 12 位含字母数字符号，首次登录强制修改）" rules={[{ required: true, min: 12 }]}><Input.Password autoComplete="new-password" /></Form.Item>}
        <Form.Item name="roles" label="角色"><Select mode="multiple" options={roleOpts} /></Form.Item>
        <Form.Item name="enabled" label="启用" valuePropName="checked"><Switch /></Form.Item>
      </Form>
    </Modal>
    <Modal open={!!editR} title="角色" onOk={saveR} onCancel={() => setEditR(null)} destroyOnClose width={640}>
      <Form form={fr} layout="vertical">
        <Form.Item name="code" label="编码" rules={[{ required: true, pattern: /^[a-z][a-z0-9_]{1,31}$/ }]}><Input disabled={!!editR?.code} /></Form.Item>
        <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
        <Form.Item name="permissions" label="权限点"><Checkbox.Group options={Object.entries(perms).map(([value, label]) => ({ value, label }))} /></Form.Item>
      </Form>
    </Modal>
    <Modal open={!!reset} title={`重置 ${reset?.username} 的密码`} onCancel={() => setReset(null)} destroyOnClose
      onOk={async () => { await post(`/system/admins/${reset.id}/reset-password`, await fp.validateFields()); message.success('已重置，对方需重新绑定二次验证'); setReset(null); load(); }}>
      <Form form={fp} layout="vertical"><Form.Item name="password" label="新密码" rules={[{ required: true, min: 12 }]}><Input.Password autoComplete="new-password" /></Form.Item></Form>
    </Modal>
  </>} />;
}
