# TICKET-018: Frontend - Register Page UI

| Field | Value |
|---|---|
| **Ticket ID** | TICKET-018 |
| **Phase** | Phase 1 - Foundation |
| **Module** | Frontend / Authentication |
| **Priority** | Critical |
| **Estimated Effort** | 3 story points |
| **Dependencies** | TICKET-003, TICKET-012 |

---

## Description

Create a Register page that allows new users to register for an account. The form includes Name, Email, Password, and Confirm Password with client-side validation matching backend rules.

After successful registration, redirect the user to the Login page with a success message.

---

## Acceptance Criteria

- [ ] RegisterPage component renders with Ant Design Form
- [ ] Fields: Name, Email, Password, Confirm Password
- [ ] Client-side validation:
- [ ] Name: required, 2-100 characters
  - [ ] Email: required, valid email format
- [ ] Password: required, min 8 characters, at least 1 uppercase, 1 number
- [ ] Confirm Password: required, must match Password
- [ ] Password strength indicator (optional: weak/medium/strong)
- [ ] Loading state while calling API
- [ ] Displays error messages from the API (e.g. "Email already exists")
- [ ] Link "Already have an account? Sign In" navigates to `/login`
- [ ] After successful registration -> redirect to `/login` with success notification
- [ ] Responsive design
- [ ] Form submit with Enter key

---

## Technical Notes

### Component Structure
```
src/pages/auth/
├── RegisterPage.tsx
└── components/
    └── RegisterForm.tsx
```

### Registration Form
```typescript
const RegisterPage: React.FC = () => {
  const navigate = useNavigate();
  const registerMutation = useMutation({
    mutationFn: authService.register,
    onSuccess: () => {
      message.success('Registration successful! Please sign in.');
      navigate('/login');
    },
  });

  return (
    <AuthLayout>
      <Card title="Create Account" style={{ maxWidth: 440 }}>
        <Form layout="vertical" onFinish={registerMutation.mutate}>
          <Form.Item
            name="name"
            label="Full Name"
            rules={[
              { required: true, message: 'Please enter your name' },
              { min: 2, message: 'Name must be at least 2 characters' },
              { max: 100, message: 'Name must be at most 100 characters' },
            ]}
          >
            <Input prefix={<UserOutlined />} placeholder="John Doe" size="large" />
          </Form.Item>

          <Form.Item name="email" label="Email" rules={[...]}>
            <Input prefix={<MailOutlined />} placeholder="john@example.com" size="large" />
          </Form.Item>

          <Form.Item
            name="password"
            label="Password"
            rules={[
              { required: true },
              { min: 8, message: 'At least 8 characters' },
              { pattern: /(?=.*[A-Z])/, message: 'At least 1 uppercase letter' },
              { pattern: /(?=.*\d)/, message: 'At least 1 number' },
            ]}
          >
            <Input.Password size="large" />
          </Form.Item>

          <Form.Item
            name="confirmPassword"
            label="Confirm Password"
            dependencies={['password']}
            rules={[
              { required: true },
              ({ getFieldValue }) => ({
                validator(_, value) {
                  if (!value || getFieldValue('password') === value) return Promise.resolve();
                  return Promise.reject('Passwords do not match');
                },
              }),
            ]}
          >
            <Input.Password size="large" />
          </Form.Item>

          <Button type="primary" htmlType="submit" loading={registerMutation.isPending} block size="large">
            Create Account
          </Button>
        </Form>
        <Link to="/login">Already have an account? Sign In</Link>
      </Card>
    </AuthLayout>
  );
};
```

### Design Notes
- Use AuthLayout like LoginPage
- Card width is slightly wider (440px) due to more fields
- Password requirements are displayed in the password field as a checklist (optional enhancement)
- Confirm password field is only validated when the Password field has been filled

---

## Files to Create/Modify

| Action | File Path |
|--------|-----------|
| Create | `frontend/src/pages/auth/RegisterPage.tsx` |
| Create | `frontend/src/pages/auth/components/RegisterForm.tsx` (optional) |
| Modify | `frontend/src/routes/index.tsx` (add `/register` route) |

---

## Testing Requirements

- [ ] Component renders all 4 fields (name, email, password, confirm password)
- [ ] Validation: empty form submit -> display all required errors
- [ ] Validation: password is not strong enough -> displays specific error
- [ ] Validation: confirm password does not match -> display error
- [ ] Success: after register -> redirect to `/login` with success message
- [ ] Error: duplicate email -> display error message from API
- [ ] Navigation: "Sign In" link navigates to `/login`
- [ ] Responsive: beautiful layout on mobile and desktop
