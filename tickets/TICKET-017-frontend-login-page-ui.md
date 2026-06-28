# TICKET-017: Frontend - Login Page UI

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-017 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Frontend / Authentication |
| **Priority** | Critical |
| **Estimated Effort** | 3 story points |
| **Dependencies** | TICKET-003, TICKET-013 |

---

## Description

Create Login page with Ant Design components. The login page is the main entry point for unauthenticated users, requiring good UX and clear validation.

Includes:
- Login form with Email and Password
- Client-side validation
- Loading state while processing
- Error message is clearly displayed
- Link to Register page
- Responsive design (desktop + mobile)

---

## Acceptance Criteria

- [x] LoginPage component renders with Ant Design Form
- [x] Email field with validation: required, email format
- [x] Password field with password type (show/hide toggle)
- [x] Login button with loading state while calling API
- [x] Display error message from API (e.g. "Invalid credentials") using Ant Design Alert or message
- [x] Link "Don't have an account? Register" navigates to `/register`
- [x] After successful login -> redirect to `/dashboard` (or previous page)
- [x] Responsive: beautiful on both desktop and mobile
- [x] Form can be submitted using Enter key
- [x] Remember me checkbox (optional - save email to localStorage)

---

## Technical Notes

### Component Structure
```
src/pages/auth/
├── LoginPage.tsx
├── LoginPage.module.css (or styled-components)
└── components/
    └── LoginForm.tsx
```

### Login Page Layout
```typescript
import { Form, Input, Button, Card, Typography, Alert } from 'antd';
import { MailOutlined, LockOutlined } from '@ant-design/icons';

const LoginPage: React.FC = () => {
  const [form] = Form.useForm();
  const loginMutation = useMutation({ mutationFn: authService.login });

  const onFinish = async (values: LoginFormValues) => {
    try {
      const response = await loginMutation.mutateAsync(values);
      // Store tokens
      // Redirect to dashboard
    } catch (error) {
      // Error handled by mutation
    }
  };

  return (
    <AuthLayout>
      <Card title="Sign In" style={{ maxWidth: 400 }}>
        {loginMutation.isError && (
          <Alert message={loginMutation.error.message} type="error" showIcon />
        )}
        <Form form={form} onFinish={onFinish} layout="vertical">
          <Form.Item
            name="email"
            rules={[
              { required: true, message: 'Please enter your email' },
              { type: 'email', message: 'Invalid email format' },
            ]}
          >
            <Input prefix={<MailOutlined />} placeholder="Email" size="large" />
          </Form.Item>
          <Form.Item
            name="password"
            rules={[{ required: true, message: 'Please enter your password' }]}
          >
            <Input.Password prefix={<LockOutlined />} placeholder="Password" size="large" />
          </Form.Item>
          <Button type="primary" htmlType="submit" loading={loginMutation.isPending} block size="large">
            Sign In
          </Button>
        </Form>
        <Link to="/register">Don't have an account? Register</Link>
      </Card>
    </AuthLayout>
  );
};
```

### Design Notes
- Use AuthLayout (centered card layout) - created in TICKET-003
- Ant Design Form validation automatically displays errors under each field
- Card width: max 400px, centered vertically and horizontally
- Logo or app name above the form

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `frontend/src/pages/auth/LoginPage.tsx` |
| Create | `frontend/src/pages/auth/components/LoginForm.tsx` (optional: separate form) |
| Modify | `frontend/src/routes/index.tsx` (add `/login` route) |
| Modify | `frontend/src/layouts/AuthLayout.tsx` (style auth pages) |

---

## Testing Requirements

- [ ] Component renders form with email and password fields
- [ ] Validation: submit empty form -> display error messages
- [ ] Validation: invalid email format -> display error
- [ ] Loading state: button displays spinner while submitting
- [ ] Error display: API error message displays correctly
- [ ] Navigation: "Register" link navigates to `/register`
- [ ] Responsive: beautiful layout on viewport 375px (mobile) and 1440px (desktop)
