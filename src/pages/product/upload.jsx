import React from 'react';
import { Card, Tabs, Alert, Space, Button } from 'antd';
import { CloudUploadOutlined, FileExcelOutlined, ArrowLeftOutlined } from '@ant-design/icons';
import { useNavigate } from 'react-router-dom';

import BigFileUpload from '../../components/upload/BigFileUpload';
import ImportModal from '../../components/excel/ImportModal';

const { TabPane } = Tabs;

/**
 * 商品批量上传页面
 */
const ProductUpload = () => {
    const navigate = useNavigate();
    const [activeTab, setActiveTab] = React.useState('excel');
    const [importModalVisible, setImportModalVisible] = React.useState(false);

    const handleExcelUploadSuccess = (result, file) => {
        console.log('Excel文件上传成功:', result);
        // 这里可以处理上传成功后的逻辑，比如刷新商品列表等
    };

    const handleFileUploadSuccess = (result, file) => {
        console.log('大文件上传成功:', result);
        // 这里可以处理上传成功后的逻辑
    };

    const handleImportSuccess = (importedData) => {
        console.log('Excel导入成功:', importedData);
        setImportModalVisible(false);
        // 这里可以处理导入成功后的逻辑，比如刷新商品列表等
    };

    return (
        <div style={{ padding: '24px' }}>
            <Space direction="vertical" style={{ width: '100%' }}>
                <Button 
                    icon={<ArrowLeftOutlined />} 
                    onClick={() => navigate('/product')}
                    style={{ marginBottom: 16 }}
                >
                    返回商品列表
                </Button>

                <Card 
                    title={
                        <Space>
                            <CloudUploadOutlined />
                            <span>商品批量上传</span>
                        </Space>
                    }
                >
                    <Alert
                        message="批量上传说明"
                        description={
                            <ul>
                                <li><strong>Excel导入</strong>：适合批量添加或更新商品信息，支持复杂表头和数据校验</li>
                                <li><strong>大文件上传</strong>：适合上传大体积文件（如图片、文档等），支持断点续传和进度监控</li>
                                <li>建议先下载模板文件，按模板格式准备数据后再上传</li>
                                <li>单次导入最多支持1000条商品数据</li>
                            </ul>
                        }
                        type="info"
                        showIcon
                        style={{ marginBottom: 24 }}
                    />

                    <Tabs activeKey={activeTab} onChange={setActiveTab}>
                        <TabPane
                            tab={
                                <span>
                                    <FileExcelOutlined />
                                    Excel导入
                                </span>
                            }
                            key="excel"
                        >
                            <div style={{ textAlign: 'center', padding: '40px 0' }}>
                                <Button
                                    type="primary"
                                    size="large"
                                    icon={<FileExcelOutlined />}
                                    onClick={() => setImportModalVisible(true)}
                                >
                                    开始Excel导入
                                </Button>
                                <div style={{ marginTop: 16, color: '#666' }}>
                                    支持 .xlsx 和 .xls 格式，最大50MB
                                </div>
                            </div>
                        </TabPane>

                        <TabPane
                            tab={
                                <span>
                                    <CloudUploadOutlined />
                                    大文件上传
                                </span>
                            }
                            key="bigfile"
                        >
                            <BigFileUpload
                                title="商品大文件上传"
                                allowedTypes={['xlsx', 'xls', 'jpg', 'jpeg', 'png', 'pdf']}
                                maxSize={100 * 1024 * 1024} // 100MB
                                onUploadSuccess={handleFileUploadSuccess}
                                onUploadError={(error, file) => {
                                    console.error('上传失败:', error);
                                }}
                            />
                        </TabPane>
                    </Tabs>
                </Card>

                <ImportModal
                    visible={importModalVisible}
                    onCancel={() => setImportModalVisible(false)}
                    onImportSuccess={handleImportSuccess}
                />
            </Space>
        </div>
    );
};

export default ProductUpload;