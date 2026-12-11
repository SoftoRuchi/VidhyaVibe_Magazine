'use client';

import { EditOutlined, PlusOutlined } from '@ant-design/icons';
import {
  Alert,
  Button,
  Form,
  Input,
  InputNumber,
  Modal,
  Select,
  Space,
  Table,
  Typography,
} from 'antd';
import { useEffect, useState } from 'react';
import api from '../../../lib/api';

type Book = {
  id: number;
  name: string;
  courseName: string;
  semesterNumber: number;
  chapterCount: number;
  unavailableReason: string | null;
};
type AccountBook = {
  id: number;
  name: string;
  bookId: number | null;
  bookName: string | null;
  sampleChapters: number | null;
};
type Account = { id: number; name: string; books: AccountBook[] };
type Credentials = { name: string; password?: string };

export default function DemoAccountsPage() {
  const [open, setOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [books, setBooks] = useState<Book[]>([]);
  const [accounts, setAccounts] = useState<AccountBook[]>([]);
  const [selected, setSelected] = useState<Record<number, number | null>>({});
  const [credentials, setCredentials] = useState<Credentials | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form] = Form.useForm<Credentials>();

  async function load() {
    setLoading(true);
    setLoadFailed(false);
    try {
      const { data } = await api.get('/admin/demo-accounts');
      setBooks(data.books);
      setAccounts(data.accounts);
    } catch {
      setLoadFailed(true);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function save({ name, password }: Credentials) {
    setError('');
    setSaving(true);
    try {
      const payload = {
        name,
        password,
        books: Object.entries(selected).map(([id, sampleChapters]) => ({
          id: Number(id),
          sampleChapters,
        })),
      };
      const { data } = editing
        ? await api.put(`/admin/demo-accounts/${editing.id}`, payload)
        : await api.post('/admin/demo-accounts', payload);
      setCredentials({ name: data.name, password });
      form.resetFields();
      setSelected({});
      await load();
    } catch (cause: any) {
      setError(cause?.response?.data?.message || 'Could not save the demo account.');
    } finally {
      setSaving(false);
    }
  }

  const rows = new Map<number, Account>();
  for (const book of accounts) {
    const account = rows.get(book.id) ?? { id: book.id, name: book.name, books: [] };
    if (book.bookName) account.books.push(book);
    rows.set(book.id, account);
  }

  function edit(account: Account) {
    setEditing(account);
    form.setFieldsValue({ name: account.name, password: '' });
    setSelected(
      Object.fromEntries(
        account.books.flatMap((book) =>
          book.bookId == null ? [] : [[book.bookId, book.sampleChapters]],
        ),
      ),
    );
    setOpen(true);
  }

  function closeModal() {
    if (saving) return;
    setOpen(false);
    setEditing(null);
    setError('');
    setCredentials(null);
    setSelected({});
    form.resetFields();
  }

  return (
    <main>
      <Typography.Title level={2}>Demo Accounts</Typography.Title>
      <Button
        type="primary"
        icon={<PlusOutlined />}
        onClick={() => setOpen(true)}
        disabled={loading || loadFailed}
        style={{ marginBottom: 16 }}
      >
        Create demo account
      </Button>
      {loadFailed ? (
        <Alert
          type="error"
          showIcon
          message="Could not load demo accounts."
          action={<Button onClick={() => void load()}>Retry</Button>}
        />
      ) : (
        <Table<Account>
          rowKey="id"
          loading={loading}
          dataSource={Array.from(rows.values())}
          locale={{ emptyText: 'No demo accounts yet' }}
          columns={[
            { title: 'Login name', dataIndex: 'name' },
            {
              title: 'Books and free chapters',
              key: 'books',
              render: (_, account) =>
                account.books.length ? (
                  <Space direction="vertical" size={4}>
                    {account.books.map((book, index) => (
                      <span key={index}>
                        {book.bookName} · {book.sampleChapters} free{' '}
                        {book.sampleChapters === 1 ? 'chapter' : 'chapters'}
                      </span>
                    ))}
                  </Space>
                ) : (
                  'No books assigned'
                ),
            },
            {
              title: 'Actions',
              key: 'actions',
              render: (_, account) => (
                <Button icon={<EditOutlined />} onClick={() => edit(account)} disabled={loading}>
                  Edit
                </Button>
              ),
            },
          ]}
        />
      )}
      <Modal
        open={open}
        forceRender
        title={
          credentials
            ? editing
              ? 'Demo account updated'
              : 'Demo account created'
            : editing
              ? 'Edit demo account'
              : 'Create demo account'
        }
        onCancel={closeModal}
        width={640}
        closable={!saving}
        maskClosable={!saving}
        footer={
          credentials ? (
            <Button type="primary" onClick={closeModal}>
              Done
            </Button>
          ) : (
            [
              <Button key="cancel" onClick={closeModal} disabled={saving}>
                Cancel
              </Button>,
              <Button
                key="create"
                type="primary"
                onClick={() => form.submit()}
                loading={saving}
                disabled={
                  !Object.keys(selected).length ||
                  Object.values(selected).some((count) => count == null)
                }
              >
                {editing ? 'Save changes' : 'Create demo account'}
              </Button>,
            ]
          )
        }
      >
        {credentials && (
          <Space direction="vertical">
            <Typography.Text copyable={{ text: credentials.name }}>
              Login name: {credentials.name}
            </Typography.Text>
            {credentials.password && (
              <>
                <Typography.Text copyable={{ text: credentials.password }}>
                  Password: {credentials.password}
                </Typography.Text>
                <Typography.Text>Copy the credentials before closing this popup.</Typography.Text>
              </>
            )}
          </Space>
        )}
        <Form
          hidden={Boolean(credentials)}
          form={form}
          layout="vertical"
          onFinish={save}
          disabled={saving}
          style={{ marginTop: 16 }}
        >
          {error && <Alert type="error" showIcon message={error} style={{ marginBottom: 16 }} />}
          <Form.Item
            name="name"
            label="Demo login name"
            rules={[
              {
                required: true,
                validator: (_, value) =>
                  value === editing?.name || /^[a-z0-9][a-z0-9._-]{2,39}$/i.test(value ?? '')
                    ? Promise.resolve()
                    : Promise.reject(new Error('Enter a valid demo login name.')),
                message:
                  'Use 3–40 letters, numbers, dots, underscores, or hyphens, starting with a letter or number.',
              },
            ]}
          >
            <Input autoComplete="off" placeholder="Example: school-demo" maxLength={40} />
          </Form.Item>
          <Form.Item
            name="password"
            label={editing ? 'New password' : 'Demo password'}
            extra={editing ? 'Leave blank to keep the current password.' : undefined}
            rules={[{ required: !editing, min: 8, whitespace: true }]}
          >
            <Input.Password autoComplete="new-password" maxLength={72} />
          </Form.Item>
          <Form.Item label="Books">
            <Select
              mode="multiple"
              showSearch
              optionFilterProp="label"
              placeholder="Search and select uploaded books"
              value={Object.keys(selected).map(Number)}
              options={books.map((book) => ({
                value: book.id,
                label: `${book.name} · ${book.courseName} · Semester ${book.semesterNumber}${book.unavailableReason ? ` · ${book.unavailableReason}` : ''}`,
                disabled:
                  Boolean(book.unavailableReason) &&
                  !Object.prototype.hasOwnProperty.call(selected, book.id),
              }))}
              onChange={(ids: number[]) => {
                setSelected((current) => {
                  const updated: Record<number, number | null> = {};
                  for (const book of books) {
                    if (!ids.includes(book.id)) continue;
                    updated[book.id] = Object.prototype.hasOwnProperty.call(current, book.id)
                      ? current[book.id]
                      : Math.min(2, book.chapterCount - 1);
                  }
                  return updated;
                });
              }}
            />
          </Form.Item>
          <Space direction="vertical" style={{ display: 'flex', marginBottom: 16 }}>
            {books
              .filter((book) => Object.prototype.hasOwnProperty.call(selected, book.id))
              .map((book) => (
                <Space key={book.id} wrap>
                  <label htmlFor={`sample-chapters-${book.id}`}>
                    Free chapters for {book.name}
                  </label>
                  <InputNumber
                    id={`sample-chapters-${book.id}`}
                    min={1}
                    max={book.chapterCount - 1}
                    precision={0}
                    value={selected[book.id]}
                    onChange={(value) =>
                      setSelected((current) => ({ ...current, [book.id]: value }))
                    }
                  />
                </Space>
              ))}
          </Space>
        </Form>
      </Modal>
    </main>
  );
}
