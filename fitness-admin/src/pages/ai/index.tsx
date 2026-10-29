// AI 服务配置：服务商（Key 加密存储，只显示打码）、场景路由、提示词版本、调用次数、调用日志
import { Tabs } from 'antd';
import ProviderTab from './components/ProviderTab';
import SceneTab from './components/SceneTab';
import PromptTab from './components/PromptTab';
import CallLogTab from './components/CallLogTab';
import QuotaTab from './components/QuotaTab';

export default function AiPage() {
  return (
    <Tabs
      items={[
        { key: 'provider', label: '服务商', children: <ProviderTab /> },
        { key: 'scene', label: '场景路由', children: <SceneTab /> },
        { key: 'prompt', label: '提示词', children: <PromptTab /> },
        { key: 'quota', label: '调用次数', children: <QuotaTab /> },
        { key: 'log', label: '调用日志', children: <CallLogTab /> }
      ]}
    />
  );
}
