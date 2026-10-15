// 管理员与角色：后台账号（新建、编辑、重置密码）、角色权限点配置
import { useEffect, useState } from 'react';
import { Button, Checkbox, Form, Input, message, Modal, Select, Space, Switch, Table, Tabs, Tag } from 'antd';
import { createAdmin, listAdmins, listRoles, resetAdminPassword, saveRole, updateAdmin } from '../../api/system';
import type { AdminAccount, AdminAccountForm, Role } from '../../types';

export default function AdminPage() {
  const [admins, setAdmins] = useState<AdminAccount[]>([]);
  const [roles, setRoles] = useState<Role[]>([]);
  const [perms, setPerms] = useState<Record<string, string>>({});

  const load = () => {
    listAdmins().then(setAdmins);
    listRoles().then(r => {
      setRoles(r.roles);
      setPerms(r.perms);
    });
  };
  useEffect(() => {
    load();
  }, []);

  const roleOptions = [{ value: 'super', label: '超级管理员' }, ...roles.map(r => ({ value: r.code, label: r.name }))];
  return (
    <Tabs
      items={[
        { key: 'admin', label: '管理员', children: <AccountTab admins={admins} roleOptions={roleOptions} onChange={load} /> },
        { key: 'role', label: '角色与权限', children: <RoleTab roles={roles} perms={perms} onChange={load} /> }
      ]}
    />
  );
}

function AccountTab({ admins, roleOptions, onChange }: { admins: AdminAccount[]; roleOptions: { value: string; label: string }[]; onChange: () => void }) {
  const [editing, setEditing] = useState<Partial<AdminAccount> | null>(null);
  const [resetting, setResetting] = useState<AdminAccount | null>(null);
  const [form] = Form.useForm<AdminAccountForm>();
  const [pwdForm] = Form.useForm<{ password: string }>();

  const open = (a?: AdminAccount) => {
    setEditing(a || {});
    form.resetFields();
    form.setFieldsValue(a ? { ...a, displayName: a.displayName ?? undefined } : { enabled: true, roles: [] });
  };
  const onSave = async () => {
    const v = await form.validateFields();
    await (editing?.id ? updateAdmin(editing.id, v) : createAdmin(v));
    message.success('已保存');
    setEditing(null);
    onChange();
  };
  const onReset = async () => {
    const { password } = await pwdForm.validateFields();
    await resetAdminPassword(resetting!.id, password);
    message.success('已重置，对方需重新绑定二次验证');
    setResetting(null);
    onChange();
  };

  return (
    <>
      <Button type="primary" style={{ marginBottom: 16 }} onClick={() => open()}>+ 新建管理员</Button>
      <Table<AdminAccount>
        rowKey="id"
        dataSource={admins}
        pagination={false}
        columns={[
          { title: '账号', dataIndex: 'username' },
          { title: '名称', dataIndex: 'displayName' },
          { title: '角色', dataIndex: 'roles', render: (rs: string[]) => rs.map(r => <Tag key={r}>{roleOptions.find(o => o.value === r)?.label || r}</Tag>) },
          { title: '二次验证', dataIndex: 'totpEnabled', render: (t: boolean) => (t ? <Tag color="green">已开</Tag> : <Tag color="orange">未开</Tag>) },
          { title: '状态', dataIndex: 'enabled', render: (e: boolean) => (e ? '启用' : '停用') },
          { title: '最近登录', render: (_, a) => `${a.lastLoginAt || ''} ${a.lastLoginIp || ''}` },
          { title: '操作', render: (_, a) => <Space><a onClick={() => open(a)}>编辑</a><a onClick={() => { pwdForm.resetFields(); setResetting(a); }}>重置密码</a></Space> }
        ]}
      />
      <Modal open={!!editing} title={editing?.id ? '编辑管理员' : '新建管理员'} onOk={onSave} onCancel={() => setEditing(null)} forceRender>
        <Form form={form} layout="vertical">
          {!editing?.id && <Form.Item name="username" label="账号" rules={[{ required: true, pattern: /^[a-zA-Z][a-zA-Z0-9_]{2,31}$/ }]}><Input /></Form.Item>}
          <Form.Item name="displayName" label="名称"><Input /></Form.Item>
          {!editing?.id && (
            <Form.Item name="password" label="初始密码（至少 12 位含字母数字符号，首次登录强制修改）" rules={[{ required: true, min: 12 }]}>
              <Input.Password autoComplete="new-password" />
            </Form.Item>
          )}
          <Form.Item name="roles" label="角色"><Select mode="multiple" options={roleOptions} /></Form.Item>
          <Form.Item name="enabled" label="启用" valuePropName="checked"><Switch /></Form.Item>
        </Form>
      </Modal>
      <Modal open={!!resetting} title={`重置 ${resetting?.username} 的密码`} onOk={onReset} onCancel={() => setResetting(null)} forceRender>
        <Form form={pwdForm} layout="vertical">
          <Form.Item name="password" label="新密码" rules={[{ required: true, min: 12 }]}><Input.Password autoComplete="new-password" /></Form.Item>
        </Form>
      </Modal>
    </>
  );
}

function RoleTab({ roles, perms, onChange }: { roles: Role[]; perms: Record<string, string>; onChange: () => void }) {
  const [editing, setEditing] = useState<Partial<Role> | null>(null);
  const [form] = Form.useForm<Role>();

  const open = (r?: Role) => {
    setEditing(r || {});
    form.resetFields();
    if (r) form.setFieldsValue(r);
  };
  const onSave = async () => {
    await saveRole(await form.validateFields());
    setEditing(null);
    onChange();
  };

  return (
    <>
      <Button type="primary" style={{ marginBottom: 16 }} onClick={() => open()}>+ 新建角色</Button>
      <Table<Role>
        rowKey="code"
        dataSource={roles}
        pagination={false}
        columns={[
          { title: '角色', render: (_, r) => `${r.name}（${r.code}）` },
          { title: '权限点', dataIndex: 'permissions', render: (ps: string[]) => ps.map(p => <Tag key={p}>{perms[p] || p}</Tag>) },
          { title: '操作', render: (_, r) => <a onClick={() => open(r)}>编辑</a> }
        ]}
      />
      <Modal open={!!editing} title="角色" onOk={onSave} onCancel={() => setEditing(null)} forceRender width={640}>
        <Form form={form} layout="vertical">
          <Form.Item name="code" label="编码" rules={[{ required: true, pattern: /^[a-z][a-z0-9_]{1,31}$/ }]}><Input disabled={!!editing?.code} /></Form.Item>
          <Form.Item name="name" label="名称" rules={[{ required: true }]}><Input /></Form.Item>
          <Form.Item name="permissions" label="权限点" initialValue={[]}>
            <Checkbox.Group options={Object.entries(perms).map(([value, label]) => ({ value, label }))} />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}
