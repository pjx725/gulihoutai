import React from 'react';
import { Card, Alert, Typography, Space } from 'antd';
import BigFileUpload from '../../components/upload/BigFileUpload';

const { Title, Paragraph } = Typography;

/**
 * 大文件上传测试页面
 * 用于测试MD5哈希计算和Web Worker功能
 */
const UploadTestPage = () => {
    const handleUploadSuccess = (result, file) => {
        console.log('文件上传成功:', result, file);
    };

    const handleUploadError = (error, file) => {
        console.error('文件上传失败:', error, file);
    };

    return (
        <div style={{ padding: '24px' }}>
            <Title level={2}>大文件上传测试 - MD5哈希加密</Title>
            
            <Alert
                message="测试说明"
                description={
                    <div>
                        <p>此页面测试大文件上传功能，包含以下特性：</p>
                        <ul>
                            <li><strong>MD5分片哈希计算</strong>：每个文件分片都会计算MD5哈希</li>
                            <li><strong>Web Worker支持</strong>：哈希计算在后台线程进行，不阻塞主线程</li>
                            <li><strong>文件总哈希</strong>：基于所有分片哈希生成文件总哈希</li>
                            <li><strong>断点续传</strong>：支持上传中断后继续上传</li>
                            <li><strong>进度监控</strong>：实时显示上传进度和哈希计算进度</li>
                            <li><strong>并发控制</strong>：支持多个分片同时上传</li>
                        </ul>
                        <p><strong>测试文件建议</strong>：使用10MB以上的文件进行测试，以观察分片和哈希计算效果。</p>
                    </div>
                }
                type="info"
                showIcon
                style={{ marginBottom: 24 }}
            />

            <Card title="文件上传测试">
                <Space direction="vertical" style={{ width: '100%' }}>
                    <Paragraph>
                        支持的文件类型：xlsx, xls, jpg, jpeg, png, gif, pdf, doc, docx
                    </Paragraph>
                    <Paragraph>
                        最大文件大小：100MB
                    </Paragraph>
                    
                    <BigFileUpload
                        title="测试大文件上传"
                        allowedTypes={['xlsx', 'xls', 'jpg', 'jpeg', 'png', 'gif', 'pdf', 'doc', 'docx']}
                        maxSize={100 * 1024 * 1024}
                        onUploadSuccess={handleUploadSuccess}
                        onUploadError={handleUploadError}
                    />
                </Space>
            </Card>

            <Card title="技术实现细节" style={{ marginTop: 24 }}>
                <Alert
                    message="MD5哈希计算流程"
                    description={
                        <div>
                            <ol>
                                <li><strong>文件分片</strong>：将大文件切分为2MB的小分片</li>
                                <li><strong>分片哈希计算</strong>：在Web Worker中为每个分片计算MD5哈希</li>
                                <li><strong>进度显示</strong>：实时显示哈希计算进度</li>
                                <li><strong>文件总哈希</strong>：将所有分片哈希合并计算得到文件总哈希</li>
                                <li><strong>上传验证</strong>：上传时包含分片哈希，用于服务端验证</li>
                                <li><strong>断点续传</strong>：基于文件哈希标识文件，支持断点续传</li>
                            </ol>
                            <p><strong>Web Worker优势</strong>：</p>
                            <ul>
                                <li>不阻塞主线程，保持UI响应流畅</li>
                                <li>并行计算多个分片哈希</li>
                                <li>支持大文件处理，避免内存溢出</li>
                            </ul>
                        </div>
                    }
                    type="success"
                    showIcon
                />
            </Card>
        </div>
    );
};

export default UploadTestPage;