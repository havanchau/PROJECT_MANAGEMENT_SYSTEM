import { Button, Card, Flex, Form, Input, Typography, message } from 'antd';
import { AxiosError } from 'axios';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';

import { useAuth } from '../hooks/useAuth';

const { Title, Text } = Typography;

export const RegisterPage = () => {
  const { register } = useAuth();
  const navigate = useNavigate();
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

    return error instanceof Error ? error.message : 'Unable to create the account';
  };

  const onFinish = async (values: {
    name: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) => {
    setIsSubmitting(true);

    try {
      await register({
        name: values.name,
        email: values.email,
        password: values.password,
      });
      message.success('Account created successfully');
      navigate('/login', { replace: true });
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
            <Text className="eyebrow">Get started</Text>
            <Title level={2} className="auth-title">
              Create your workspace account
            </Title>
            <Text type="secondary">Set up access for planning, delivery, and realtime team flow.</Text>
          </Flex>

          <Form form={form} layout="vertical" onFinish={(values) => void onFinish(values)}>
            <Form.Item label="Full name" name="name" rules={[{ required: true, min: 2, max: 100 }]}>
              <Input placeholder="Jane Doe" size="large" />
            </Form.Item>
            <Form.Item label="Email" name="email" rules={[{ required: true, type: 'email' }]}>
              <Input placeholder="name@company.com" size="large" />
            </Form.Item>
            <Form.Item
              label="Password"
              name="password"
              rules={[
                { required: true, min: 8 },
                {
                  pattern: /^(?=.*[A-Z])(?=.*\d).+$/,
                  message: 'Use at least 1 uppercase letter and 1 number',
                },
              ]}
            >
              <Input.Password placeholder="Create a password" size="large" />
            </Form.Item>
            <Form.Item
              label="Confirm password"
              name="confirmPassword"
              dependencies={['password']}
              rules={[
                { required: true },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    if (!value || getFieldValue('password') === value) {
                      return Promise.resolve();
                    }

                    return Promise.reject(new Error('Passwords do not match'));
                  },
                }),
              ]}
            >
              <Input.Password placeholder="Repeat your password" size="large" />
            </Form.Item>
            <Button type="primary" htmlType="submit" size="large" loading={isSubmitting} block>
              Create account
            </Button>
            <Text type="secondary">
              Already have an account? <Link to="/login">Sign in</Link>
            </Text>
          </Form>
        </Flex>
      </Card>
    </Flex>
  );
};
