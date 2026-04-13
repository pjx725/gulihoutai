import React, { useState } from 'react';
import { 
    Modal, 
    Upload, 
    Button, 
    Progress, 
    message, 
    Steps, 
    Alert,
    Space 
} from 'antd';
import { UploadOutlined, DownloadOutlined, InboxOutlined } from '@ant-design/icons';
import { importProductsFromExcel, generateImportTemplate, saveAs } from '../../utils/excelUtils';

const { Dragger } = Upload;
const { Step } = Steps;

/**
 * Excel导入模态框组件
 */
const ImportModal = ({ visible, onCancel, onImportSuccess }) => {
    const [currentStep, setCurrentStep] = useState(0);
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [importData, setImportData] = useState([]);
    const [progress, setProgress] = useState(0);
    const [validationErrors, setValidationErrors] = useState([]);

    const steps = [
        {
            title: '上传文件',
            description: '选择要导入的Excel文件'
        },
        {
            title: '数据验证',
            description: '检查数据格式和完整性'
        },
        {
            title: '导入确认',
            description: '确认导入数据'
        }
    ];

    // 下载模板
    const handleDownloadTemplate = () => {
        try {
            const blob = generateImportTemplate();
            saveAs(blob, `商品导入模板_${new Date().getTime()}.xlsx`);
            message.success('模板下载成功');
        } catch (error) {
            console.error('下载模板失败:', error);
            message.error('下载模板失败');
        }
    };



    // 上传文件处理
    const uploadProps = {
        name: 'file',
        multiple: false,
        accept: '.xlsx,.xls',
        showUploadList: false,
        beforeUpload: async (file) => {
            try {
                setFile(file);
                setUploading(true);
                
                // 模拟上传进度
                const interval = setInterval(() => {
                    setProgress(prev => {
                        if (prev >= 90) {
                            clearInterval(interval);
                            return 90;
                        }
                        return prev + 10;
                    });
                }, 200);

                // 解析Excel文件
                const data = await importProductsFromExcel(file);
                
                clearInterval(interval);
                setProgress(100);
                setImportData(data);
                
                // 验证数据
                const errors = validateImportData(data);
                setValidationErrors(errors);
                
                if (errors.length === 0) {
                    setCurrentStep(1);
                    message.success(`成功解析 ${data.length} 条商品数据`);
                } else {
                    message.warning(`发现 ${errors.length} 条数据验证错误`);
                }
                
            } catch (error) {
                message.error(`文件解析失败: ${error.message}`);
            } finally {
                setUploading(false);
                setProgress(0);
            }
            
            return false; // 阻止自动上传
        }
    };

    // 数据验证
    const validateImportData = (data) => {
        const errors = [];
        
        data.forEach((item, index) => {
            const line = index + 1;
            
            if (!item.name || item.name.trim().length === 0) {
                errors.push(`第${line}行: 商品名称不能为空`);
            }
            
            if (!item.categoryName || item.categoryName.trim().length === 0) {
                errors.push(`第${line}行: 商品分类不能为空`);
            }
            
            if (item.price <= 0) {
                errors.push(`第${line}行: 价格必须大于0`);
            }
            
            if (item.name.length > 100) {
                errors.push(`第${line}行: 商品名称不能超过100个字符`);
            }
            
            if (item.desc && item.desc.length > 500) {
                errors.push(`第${line}行: 商品描述不能超过500个字符`);
            }
        });
        
        return errors;
    };

    // 确认导入
    const handleConfirmImport = async () => {
        if (validationErrors.length > 0) {
            message.warning('请先解决数据验证错误');
            return;
        }
        
        try {
            setUploading(true);
            // 这里应该调用实际的导入API
            // const result = await reqImportProducts(importData);
            // 模拟API调用
            await new Promise(resolve => setTimeout(resolve, 1500));
            
            message.success(`成功导入 ${importData.length} 条商品数据`);
            onImportSuccess && onImportSuccess(importData);
            handleReset();
        } catch (error) {
            message.error(`导入失败: ${error.message}`);
        } finally {
            setUploading(false);
        }
    };

    // 重置状态
    const handleReset = () => {
        setFile(null);
        setCurrentStep(0);
        setImportData([]);
        setProgress(0);
        setValidationErrors([]);
        onCancel();
    };

    // 渲染步骤内容
    const renderStepContent = () => {
        switch (currentStep) {
            case 0:
                return (
                    <div style={{ padding: '20px 0' }}>
                        <Alert
                            message="导入说明"
                            description={
                                <ul style={{ marginBottom: 0, paddingLeft: 20 }}>
                                    <li>请下载模板文件，按照模板格式填写数据</li>
                                    <li>支持.xlsx和.xls格式文件</li>
                                    <li>单次导入最多支持1000条商品数据</li>
                                    <li>导入前请确保数据格式正确</li>
                                </ul>
                            }
                            type="info"
                            showIcon
                            style={{ marginBottom: 20 }}
                        />
                        
                        <Space style={{ marginBottom: 20, width: '100%', justifyContent: 'center' }}>
                            <Button 
                                type="primary" 
                                icon={<DownloadOutlined />}
                                onClick={handleDownloadTemplate}
                            >
                                下载导入模板
                            </Button>
                        </Space>
                        
                        <Dragger {...uploadProps}>
                            <p className="ant-upload-drag-icon">
                                <InboxOutlined />
                            </p>
                            <p className="ant-upload-text">点击或拖拽文件到此处上传</p>
                            <p className="ant-upload-hint">
                                支持单个.xlsx或.xls文件，最大不超过50MB
                            </p>
                        </Dragger>
                        
                        {uploading && (
                            <div style={{ marginTop: 20 }}>
                                <Progress percent={progress} status="active" />
                                <p style={{ textAlign: 'center', marginTop: 10 }}>
                                    正在解析Excel文件...
                                </p>
                            </div>
                        )}
                    </div>
                );
                
            case 1:
                return (
                    <div style={{ padding: '20px 0' }}>
                        <Alert
                            message="数据验证结果"
                            description={`共解析出 ${importData.length} 条商品数据，发现 ${validationErrors.length} 条验证错误`}
                            type={validationErrors.length === 0 ? 'success' : 'warning'}
                            showIcon
                            style={{ marginBottom: 20 }}
                        />
                        
                        {validationErrors.length > 0 && (
                            <div style={{ marginBottom: 20 }}>
                                <Alert
                                    message="验证错误详情"
                                    description={
                                        <ul style={{ marginBottom: 0 }}>
                                            {validationErrors.slice(0, 5).map((error, index) => (
                                                <li key={index} style={{ color: '#ff4d4f' }}>
                                                    {error}
                                                </li>
                                            ))}
                                            {validationErrors.length > 5 && (
                                                <li>...还有 {validationErrors.length - 5} 条错误</li>
                                            )}
                                        </ul>
                                    }
                                    type="error"
                                    showIcon
                                />
                            </div>
                        )}
                        
                        <div style={{ maxHeight: 300, overflow: 'auto', marginBottom: 20 }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr style={{ backgroundColor: '#fafafa' }}>
                                        <th style={{ padding: '8px', border: '1px solid #d9d9d9' }}>商品名称</th>
                                        <th style={{ padding: '8px', border: '1px solid #d9d9d9' }}>分类</th>
                                        <th style={{ padding: '8px', border: '1px solid #d9d9d9' }}>价格</th>
                                        <th style={{ padding: '8px', border: '1px solid #d9d9d9' }}>状态</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {importData.slice(0, 10).map((item, index) => (
                                        <tr key={index}>
                                            <td style={{ padding: '8px', border: '1px solid #d9d9d9' }}>{item.name}</td>
                                            <td style={{ padding: '8px', border: '1px solid #d9d9d9' }}>{item.categoryName}</td>
                                            <td style={{ padding: '8px', border: '1px solid #d9d9d9' }}>¥{item.price}</td>
                                            <td style={{ padding: '8px', border: '1px solid #d9d9d9' }}>
                                                {item.status === 1 ? '在售' : '已下架'}
                                            </td>
                                        </tr>
                                    ))}
                                    {importData.length > 10 && (
                                        <tr>
                                            <td colSpan="4" style={{ padding: '8px', textAlign: 'center', border: '1px solid #d9d9d9' }}>
                                                ...还有 {importData.length - 10} 条数据
                                            </td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>
                );
                
            case 2:
                return (
                    <div style={{ padding: '20px 0' }}>
                        <Alert
                            message="确认导入"
                            description="请确认导入数据，导入后将无法撤销"
                            type="info"
                            showIcon
                            style={{ marginBottom: 20 }}
                        />
                        
                        <div style={{ textAlign: 'center', padding: '40px 0' }}>
                            <p style={{ fontSize: '16px', marginBottom: '20px' }}>
                                确定要导入 <strong>{importData.length}</strong> 条商品数据吗？
                            </p>
                            <Space>
                                <Button onClick={() => setCurrentStep(1)}>
                                    返回检查
                                </Button>
                                <Button 
                                    type="primary" 
                                    onClick={handleConfirmImport}
                                    loading={uploading}
                                >
                                    确认导入
                                </Button>
                            </Space>
                        </div>
                    </div>
                );
                
            default:
                return null;
        }
    };

    return (
        <Modal
            title="Excel导入商品"
            open={visible}
            onCancel={handleReset}
            width={700}
            footer={[
                <Button key="back" onClick={handleReset}>
                    取消
                </Button>,
                currentStep > 0 && currentStep < 2 && (
                    <Button key="next" type="primary" onClick={() => setCurrentStep(currentStep + 1)}>
                        下一步
                    </Button>
                )
            ].filter(Boolean)}
        >
            <Steps current={currentStep} style={{ marginBottom: 30 }}>
                {steps.map(item => (
                    <Step key={item.title} title={item.title} description={item.description} />
                ))}
            </Steps>
            
            {renderStepContent()}
        </Modal>
    );
};

export default ImportModal;