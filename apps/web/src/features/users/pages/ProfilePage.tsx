import { UserOutlined } from '@ant-design/icons';
import {
  Avatar,
  Breadcrumb,
  Button,
  Card,
  Col,
  Descriptions,
  Flex,
  Form,
  Input,
  Row,
  Tabs,
  Typography,
  Upload,
  message,
} from 'antd';
import { RcFile } from 'antd/es/upload';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';

import { useAuth } from '@features/auth/hooks/useAuth';

import { userService } from '../services/user.service';

const { Title, Text } = Typography;

const getErrorMessage = (error: unknown, fallback: string): string => {
  if (error instanceof AxiosError) {
    const responseMessage = (error.response?.data as { message?: string | string[] } | undefined)?.message;

    if (Array.isArray(responseMessage)) {
      return responseMessage.join(', ');
    }

    if (responseMessage) {
      return responseMessage;
    }
  }

  return error instanceof Error ? error.message : fallback;
};

export const ProfilePage = () => {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [profileForm] = Form.useForm();
  const [passwordForm] = Form.useForm();

  const profileQuery = useQuery({
    queryKey: ['users', 'me'],
    queryFn: userService.getProfile,
    initialData: user ?? undefined,
  });

  const currentUser = profileQuery.data;

  const updateProfileMutation = useMutation({
    mutationFn: (payload: { name: string }) => {
      if (!currentUser) {
        throw new Error('Profile is not loaded');
      }

      return userService.updateProfile(currentUser.id, payload);
    },
    onSuccess: async () => {
      message.success('Profile updated successfully');
      await queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
    },
    onError: (error) => {
      message.error(getErrorMessage(error, 'Unable to update profile'));
    },
  });

  const changePasswordMutation = useMutation({
    mutationFn: userService.changePassword,
    onSuccess: () => {
      passwordForm.resetFields();
      message.success('Password changed successfully');
    },
    onError: (error) => {
      message.error(getErrorMessage(error, 'Unable to change password'));
    },
  });

  const avatarMutation = useMutation({
    mutationFn: async (file: RcFile) => {
      if (!currentUser) {
        throw new Error('Profile is not loaded');
      }

      const upload = await userService.getAvatarUploadUrl(currentUser.id, {
        fileName: file.name,
        contentType: file.type,
        fileSize: file.size,
      });

      await userService.uploadAvatar(upload.uploadUrl, file);
      return upload;
    },
    onSuccess: async () => {
      message.success('Avatar uploaded successfully');
      await queryClient.invalidateQueries({ queryKey: ['users', 'me'] });
    },
    onError: (error) => {
      message.error(getErrorMessage(error, 'Unable to upload avatar'));
    },
  });

  const beforeAvatarUpload = (file: RcFile) => {
    const isImage = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
    const isUnderLimit = file.size <= 5 * 1024 * 1024;

    if (!isImage) {
      message.error('Only JPG, PNG, or WebP images are allowed');
      return Upload.LIST_IGNORE;
    }

    if (!isUnderLimit) {
      message.error('Image must be smaller than 5MB');
      return Upload.LIST_IGNORE;
    }

    avatarMutation.mutate(file);
    return false;
  };

  return (
    <Flex vertical gap={24}>
      <Breadcrumb items={[{ title: 'Home' }, { title: 'Profile' }]} />

      <Flex justify="space-between" align="flex-start" gap={16} wrap="wrap">
        <div>
          <Text className="eyebrow">Profile</Text>
          <Title level={2} style={{ marginTop: 8, marginBottom: 8 }}>
            Account settings
          </Title>
          <Text type="secondary">Manage your profile details and sign-in security.</Text>
        </div>
      </Flex>

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={8}>
          <Card>
            <Flex vertical align="center" gap={16}>
              <Upload showUploadList={false} beforeUpload={beforeAvatarUpload}>
                <Avatar
                  size={112}
                  src={currentUser?.avatar ?? undefined}
                  icon={<UserOutlined />}
                  style={{ cursor: 'pointer' }}
                />
              </Upload>
              <div style={{ textAlign: 'center' }}>
                <Title level={4} style={{ marginBottom: 4 }}>
                  {currentUser?.name ?? 'Loading...'}
                </Title>
                <Text type="secondary">{currentUser?.email}</Text>
              </div>
              <Descriptions column={1} size="small">
                <Descriptions.Item label="Role">{currentUser?.role}</Descriptions.Item>
                <Descriptions.Item label="Created">
                  {currentUser?.createdAt ? new Date(currentUser.createdAt).toLocaleDateString() : '-'}
                </Descriptions.Item>
              </Descriptions>
            </Flex>
          </Card>
        </Col>

        <Col xs={24} lg={16}>
          <Card>
            <Tabs
              items={[
                {
                  key: 'profile',
                  label: 'Profile',
                  children: (
                    <Form
                      form={profileForm}
                      layout="vertical"
                      initialValues={{ name: currentUser?.name }}
                      onFinish={(values) => updateProfileMutation.mutate(values)}
                    >
                      <Form.Item name="name" label="Full name" rules={[{ required: true, min: 2, max: 100 }]}>
                        <Input size="large" placeholder="Your full name" />
                      </Form.Item>
                      <Button
                        type="primary"
                        htmlType="submit"
                        loading={updateProfileMutation.isPending}
                      >
                        Save profile
                      </Button>
                    </Form>
                  ),
                },
                {
                  key: 'security',
                  label: 'Security',
                  children: (
                    <Form
                      form={passwordForm}
                      layout="vertical"
                      onFinish={(values) => changePasswordMutation.mutate(values)}
                    >
                      <Form.Item name="currentPassword" label="Current password" rules={[{ required: true }]}>
                        <Input.Password size="large" />
                      </Form.Item>
                      <Form.Item
                        name="newPassword"
                        label="New password"
                        rules={[
                          { required: true, min: 8 },
                          {
                            pattern: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z\d]).+$/,
                            message: 'Use uppercase, lowercase, number, and special character',
                          },
                        ]}
                      >
                        <Input.Password size="large" />
                      </Form.Item>
                      <Form.Item
                        name="confirmPassword"
                        label="Confirm new password"
                        dependencies={['newPassword']}
                        rules={[
                          { required: true },
                          ({ getFieldValue }) => ({
                            validator(_, value) {
                              if (!value || getFieldValue('newPassword') === value) {
                                return Promise.resolve();
                              }

                              return Promise.reject(new Error('Passwords do not match'));
                            },
                          }),
                        ]}
                      >
                        <Input.Password size="large" />
                      </Form.Item>
                      <Button
                        type="primary"
                        htmlType="submit"
                        loading={changePasswordMutation.isPending}
                      >
                        Change password
                      </Button>
                    </Form>
                  ),
                },
              ]}
            />
          </Card>
        </Col>
      </Row>
    </Flex>
  );
};
