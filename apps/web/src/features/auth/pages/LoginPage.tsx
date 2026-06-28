import { Button, Card, Checkbox, Flex, Form, Input, Typography, message } from 'antd';
import { AxiosError } from 'axios';
import { useState } from 'react';
import { useLocation, useNavigate, Link } from 'react-router-dom';

import { useAuth } from '../hooks/useAuth';

const { Title, Text } = Typography;

export const LoginPage = () => {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form] = Form.useForm();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const getErrorMessage = (error: unknown): string => {
    if (error instanceof AxiosError) {
      const responseMessage = (error.response?.data as { message?: string | string[] } | undefined)?.message;

      if (Array.isArray(responseMessage)) {
        return responseMessage.join(', ');
      }

      if (responseMessage) {
        return responseMessage;
      }
    }

    return error instanceof Error ? error.message : 'Unable to sign in with the provided credentials';
  };

  const onFinish = async (values: { email: string; password: string }) => {
    setIsSubmitting(true);

    try {
      await login(values);
      message.success('Signed in successfully');
      navigate((location.state as { from?: string } | undefined)?.from ?? '/dashboard', {
        replace: true,
      });
    } catch (error) {
      message.error(getErrorMessage(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Flex align="center" justify="center" className="auth-page">
      <Card className="auth-card">
        <Flex vertical gap={24}>
          <Flex vertical gap={8}>
            <Text className="eyebrow">Welcome back</Text>
            <Title level={2} className="auth-title">
              Sign in
            </Title>
            <Text type="secondary">Access projects, board updates, and team activity.</Text>
          </Flex>

          <Form form={form} layout="vertical" onFinish={(values) => void onFinish(values)}>
            <Form.Item label="Email" name="email" rules={[{ required: true, type: 'email' }]}>
              <Input placeholder="name@company.com" size="large" />
            </Form.Item>
            <Form.Item label="Password" name="password" rules={[{ required: true, min: 8 }]}>
              <Input.Password placeholder="Enter your password" size="large" />
            </Form.Item>
            <Flex justify="space-between" align="center">
              <Checkbox>Remember me</Checkbox>
              <Link to="/register">Create account</Link>
            </Flex>
            <Button type="primary" htmlType="submit" size="large" loading={isSubmitting} block>
              Sign in
            </Button>
          </Form>
        </Flex>
      </Card>
    </Flex>
  );
};
