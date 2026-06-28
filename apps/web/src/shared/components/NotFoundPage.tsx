import { Button, Empty, Flex } from 'antd';
import { useNavigate } from 'react-router-dom';

export const NotFoundPage = () => {
  const navigate = useNavigate();

  return (
    <Flex className="empty-page" align="center" justify="center">
      <Empty description="We could not find that page." image={Empty.PRESENTED_IMAGE_SIMPLE}>
        <Button type="primary" onClick={() => navigate('/dashboard')}>
          Back to dashboard
        </Button>
      </Empty>
    </Flex>
  );
};
