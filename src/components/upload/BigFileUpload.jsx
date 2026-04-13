import React, { useState, useRef } from 'react';
import { 
    Upload, 
    Button, 
    Progress, 
    message, 
    Alert, 
    Space, 
    Row, 
    Col,
    Card,
    Statistic,
} from 'antd';
import { 
    UploadOutlined, 
    PauseCircleOutlined, 
    PlayCircleOutlined, 
    CloseCircleOutlined,
    CloudUploadOutlined,
    FileExcelOutlined,
    FileImageOutlined,
    FilePdfOutlined
} from '@ant-design/icons';
import { createUploadManager, formatFileSize, validateFileType, validateFileSize } from '../../utils/uploadUtils';

const { Dragger } = Upload;

// 支持的Excel文件类型
const EXCEL_TYPES = ['xlsx', 'xls'];
// 支持的其他文件类型（可根据需要扩展）
const OTHER_TYPES = ['jpg', 'jpeg', 'png', 'gif', 'pdf', 'doc', 'docx'];
// 最大文件大小：100MB
const MAX_FILE_SIZE = 100 * 1024 * 1024;

/**
 * 大文件上传组件
 */
const BigFileUpload = ({ 
    onUploadSuccess, 
    onUploadError,
    allowedTypes = [...EXCEL_TYPES, ...OTHER_TYPES],
    maxSize = MAX_FILE_SIZE,
    title = "大文件上传"
}) => {
    const [file, setFile] = useState(null);
    const [uploading, setUploading] = useState(false);
    const [progress, setProgress] = useState(0);  //上传总体进度百分比（0~100），用于渲染 Progress 组件
    const [uploadStatus, setUploadStatus] = useState('idle'); // 上传流程的当前阶段，可选值：'idle'：未开始或已取消；'uploading'：上传中；'paused'：已暂停；'completed'：上传完成；'error'：上传失败
    const [uploadStats, setUploadStats] = useState({
        uploadedChunks: 0,  // 已成功上传的分片数量
        totalChunks: 0,     // 总分片数量
        speed: 0,          // 上传速度（字节/秒）
        remainingTime: 0,  // 剩余时间（秒）
        hashProgress: 0,   // 哈希计算进度
        calculatedHashes: 0, // 已计算哈希的分片数量
        fileHash: null,    // 文件总哈希
        status: 'idle'     // 当前状态：idle, calculating_hashes, hashes_calculated, checking_status, uploading, merging, completed, error
    });

    const uploadManagerRef = useRef(null);  //存储 createUploadManager 返回的上传管理器实例
    const speedTimerRef = useRef(null);  //在停止速度计算或组件卸载时清除定时器，避免内存泄漏
    const lastUploadedRef = useRef(0);   //记录上一次速度计算时已经上传的分片数量
    const lastTimeRef = useRef(Date.now());  //记录上一次速度计算时的时间戳（毫秒）

    // 文件选择处理
    const handleFileSelect = (selectedFile) => {
        // 验证文件类型
        if (!validateFileType(selectedFile, allowedTypes)) {
            message.error(`不支持的文件类型，请上传 ${allowedTypes.join(', ')} 格式的文件`);
            return false;
        }

        // 验证文件大小
        if (!validateFileSize(selectedFile, maxSize)) {
            message.error(`文件过大，最大支持 ${formatFileSize(maxSize)}`);
            return false;
        }

        setFile(selectedFile);
        setUploadStatus('idle');
        setProgress(0);
        setUploadStats({
            uploadedChunks: 0,
            totalChunks: 0,
            speed: 0,
            remainingTime: 0
        });

        return false; // 阻止默认上传行为
    };

    // 开始上传
    const handleStartUpload = async () => {
        if (!file) {
            message.warning('请先选择文件');
            return;
        }

        try {
            setUploading(true);
            setUploadStatus('uploading');
            
            // 创建上传管理器
            uploadManagerRef.current = createUploadManager({
                chunkSize: 2 * 1024 * 1024, // 2MB per chunk
                maxConcurrent: 3,
                maxRetry: 3
            });

            // 初始化速度计算
            lastUploadedRef.current = 0;
            lastTimeRef.current = Date.now();
            startSpeedCalculation();

            // 开始上传
            await uploadManagerRef.current.upload(file, {
                onProgress: (stats) => {  //每次成功上传一个分片后触发
                    setProgress(stats.progress || 0);
                    
                    // 更新上传状态
                    const newStats = {
                        uploadedChunks: stats.uploaded || 0,
                        totalChunks: stats.total || 0
                    };
                    
                    // 添加哈希相关信息
                    if (stats.hashProgress !== undefined) {
                        newStats.hashProgress = stats.hashProgress;
                    }
                    
                    if (stats.calculatedHashes !== undefined) {
                        newStats.calculatedHashes = stats.calculatedHashes;
                    }
                    
                    if (stats.fileIdentifier) {
                        newStats.fileIdentifier = stats.fileIdentifier;
                    }
                    if (stats.realFileMD5) {
                        newStats.realFileMD5 = stats.realFileMD5;
                    }
                    if (stats.message) {
                        newStats.message = stats.message;
                    }
                    
                    if (stats.status) {
                        newStats.status = stats.status;
                        // 更新上传状态以反映当前阶段
                        if (stats.status === 'calculating_hashes') {
                            setUploadStatus('calculating');
                        } else if (stats.status === 'hashes_calculated') {
                            setUploadStatus('hashes_calculated');
                        } else if (stats.status === 'checking_upload_status') {
                            setUploadStatus('checking');
                        } else if (stats.status === 'ready_to_upload') {
                            setUploadStatus('ready');
                        }
                    } else if (stats.progress > 0 && stats.progress < 100) {
                        newStats.status = 'uploading';
                        setUploadStatus('uploading');
                    }
                    
                    // 更新pendingChunks信息
                    if (stats.pendingChunks !== undefined) {
                        newStats.pendingChunks = stats.pendingChunks;
                    }
                    
                    setUploadStats(prev => ({ ...prev, ...newStats }));
                },
                onComplete: (result) => {  //所有分片上传成功，后端合并完成后触发
                    setUploadStatus('completed');
                    setProgress(100);
                    setUploadStats(prev => ({
                        ...prev,
                        status: 'completed',
                        uploadedChunks: prev.totalChunks
                    }));
                    stopSpeedCalculation();
                    message.success('文件上传成功');
                    onUploadSuccess && onUploadSuccess(result, file);
                },
                onError: (error) => {   //上传过程中发生不可恢复的错误时触发
                    setUploadStatus('error');
                    setUploadStats(prev => ({ ...prev, status: 'error' }));
                    stopSpeedCalculation();
                    message.error(`上传失败: ${error.message}`);
                    onUploadError && onUploadError(error, file);
                }
            });

        } catch (error) {
            setUploadStatus('error');
            setUploading(false);
            message.error(`上传启动失败: ${error.message}`);
        } finally {
            setUploading(false);
        }
    };

    // 暂停上传
    const handlePauseUpload = () => {
        if (uploadManagerRef.current) {
            uploadManagerRef.current.pause();
            setUploadStatus('paused');
            stopSpeedCalculation();
            message.info('上传已暂停');
        }
    };

    // 恢复上传
    const handleResumeUpload = () => {
        if (uploadManagerRef.current) {
            uploadManagerRef.current.resume();
            setUploadStatus('uploading');
            startSpeedCalculation();
            message.info('上传已恢复');
        }
    };

    // 取消上传
    const handleCancelUpload = () => {
        if (uploadManagerRef.current) {
            uploadManagerRef.current.cancel();
            setFile(null);
            setUploadStatus('idle');
            setProgress(0);
            stopSpeedCalculation();
            message.info('上传已取消');
        }
    };

    // 开始计算上传速度
    const startSpeedCalculation = () => {
        if (speedTimerRef.current) {
            clearInterval(speedTimerRef.current);
        }

        speedTimerRef.current = setInterval(() => {
            const now = Date.now();
            const timeDiff = (now - lastTimeRef.current) / 1000; // 秒
            
            if (timeDiff > 0 && uploadStats.uploadedChunks > lastUploadedRef.current) {
                const chunksDiff = uploadStats.uploadedChunks - lastUploadedRef.current;
                const chunkSize = uploadManagerRef.current?.config?.chunkSize || 2 * 1024 * 1024;
                const bytesDiff = chunksDiff * chunkSize;
                const speed = bytesDiff / timeDiff; // bytes per second
                
                // 计算剩余时间
                const remainingChunks = uploadStats.totalChunks - uploadStats.uploadedChunks;
                const remainingBytes = remainingChunks * chunkSize;
                const remainingTime = speed > 0 ? remainingBytes / speed : 0;

                setUploadStats(prev => ({
                    ...prev,
                    speed,
                    remainingTime
                }));

                lastUploadedRef.current = uploadStats.uploadedChunks;
                lastTimeRef.current = now;
            }
        }, 1000);
    };

    // 停止计算上传速度
    const stopSpeedCalculation = () => {
        if (speedTimerRef.current) {
            clearInterval(speedTimerRef.current);
            speedTimerRef.current = null;
        }
    };

    // 渲染文件信息
    const renderFileInfo = () => {
        if (!file) return null;

        const fileType = file.name.split('.').pop().toLowerCase();
        const isExcel = EXCEL_TYPES.includes(fileType);
        
        let fileIcon = <FileImageOutlined />;
        if (isExcel) fileIcon = <FileExcelOutlined />;
        else if (fileType === 'pdf') fileIcon = <FilePdfOutlined />;

        return (
            <Card size="small" style={{ marginTop: 16 }}>
                <Row gutter={16} align="middle">
                    <Col>
                        <div style={{ fontSize: 32 }}>{fileIcon}</div>
                    </Col>
                    <Col flex="auto">
                        <div style={{ marginBottom: 4 }}>
                            <strong>{file.name}</strong>
                        </div>
                        <div style={{ color: '#666', fontSize: 12 }}>
                            {formatFileSize(file.size)} • {fileType.toUpperCase()} 格式
                        </div>
                    </Col>
                </Row>
            </Card>
        );
    };

    // 渲染上传统计信息
    const renderStats = () => {
        if (uploadStatus === 'idle' && uploadStats.status === 'idle') return null;

        const { speed, remainingTime, uploadedChunks, totalChunks, hashProgress, calculatedHashes, fileHash, status } = uploadStats;
        const chunkSize = uploadManagerRef.current?.config?.chunkSize || 2 * 1024 * 1024;
        const uploadedSize = uploadedChunks * chunkSize;
        const totalSize = totalChunks * chunkSize;

        const formatTime = (seconds) => {
            if (seconds < 60) return `${Math.ceil(seconds)}秒`;
            if (seconds < 3600) return `${Math.ceil(seconds / 60)}分钟`;
            return `${Math.ceil(seconds / 3600)}小时`;
        };

        // 根据状态显示不同的统计信息
        const isCalculatingHashes = status === 'calculating_hashes' || uploadStatus === 'calculating';
        const isHashesCalculated = status === 'hashes_calculated' || uploadStatus === 'hashes_calculated';
        const isReady = status === 'ready_to_upload' || uploadStatus === 'ready';

        return (
            <div style={{ marginTop: 16 }}>
                {/* 哈希计算进度 */}
                {(isCalculatingHashes || isHashesCalculated) && hashProgress !== undefined && (
                    <div style={{ marginBottom: 16 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                            <span>哈希计算进度</span>
                            <span>{hashProgress.toFixed(1)}%</span>
                        </div>
                        <Progress 
                            percent={hashProgress} 
                            status={isHashesCalculated ? "success" : "active"}
                            strokeColor={isHashesCalculated ? "#52c41a" : "#1890ff"}
                        />
                        {calculatedHashes !== undefined && totalChunks > 0 && (
                            <div style={{ fontSize: 12, color: '#666', marginTop: 4 }}>
                                已计算 {calculatedHashes}/{totalChunks} 个分片哈希
                            </div>
                        )}
                        {fileIdentifier && (
                            <div style={{ fontSize: 12, color: '#1890ff', marginTop: 4, fontFamily: 'monospace' }}>
                                文件标识: {fileIdentifier.substring(0, 16)}... (用于断点续传)
                            </div>
                        )}
                        {realFileMD5 && (
                            <div style={{ fontSize: 12, color: '#52c41a', marginTop: 4, fontFamily: 'monospace' }}>
                                真实MD5: {realFileMD5} (用于完整性验证)
                            </div>
                        )}
                        {message && (
                            <div style={{ fontSize: 12, color: '#666', marginTop: 4, fontStyle: 'italic' }}>
                                {message}
                            </div>
                        )}
                    </div>
                )}

                {/* 上传统计信息 */}
                {(uploadStatus === 'uploading' || uploadStatus === 'paused' || isReady) && totalChunks > 0 && (
                    <Row gutter={16}>
                        <Col span={6}>
                            <Statistic 
                                title="上传速度" 
                                value={speed > 0 ? formatFileSize(speed) : '0 B'} 
                                suffix="/秒"
                            />
                        </Col>
                        <Col span={6}>
                            <Statistic 
                                title="剩余时间" 
                                value={remainingTime > 0 ? formatTime(remainingTime) : '--'}
                            />
                        </Col>
                        <Col span={6}>
                            <Statistic 
                                title="上传进度" 
                                value={`${uploadedChunks}/${totalChunks}`}
                                suffix="分片"
                            />
                        </Col>
                        <Col span={6}>
                            <Statistic 
                                title="已上传" 
                                value={formatFileSize(uploadedSize)}
                                suffix={`/ ${formatFileSize(totalSize)}`}
                            />
                        </Col>
                    </Row>
                )}

                {/* 待上传分片信息 */}
                {isReady && uploadStats.pendingChunks !== undefined && (
                    <Alert
                        message={`准备上传 ${uploadStats.pendingChunks} 个分片`}
                        description={`已跳过 ${uploadedChunks} 个已上传分片`}
                        type="info"
                        showIcon
                        style={{ marginTop: 16 }}
                    />
                )}
            </div>
        );
    };

    // 渲染状态提示
    const renderStatusAlert = () => {
        const currentStatus = uploadStats.status || uploadStatus;
        
        switch (currentStatus) {
            case 'calculating_hashes':
            case 'calculating':
                return (
                    <Alert
                        message="正在计算文件哈希"
                        description="使用Web Worker计算文件分片的MD5哈希，请稍候..."
                        type="info"
                        showIcon
                        style={{ marginTop: 16 }}
                    />
                );
            case 'hashes_calculated':
                return (
                    <Alert
                        message="哈希计算完成"
                        description="文件分片MD5哈希已计算完成，准备检查上传状态"
                        type="success"
                        showIcon
                        style={{ marginTop: 16 }}
                    />
                );
            case 'checking_upload_status':
            case 'checking':
                return (
                    <Alert
                        message="检查上传状态"
                        description="正在检查服务器上的上传记录，支持断点续传"
                        type="info"
                        showIcon
                        style={{ marginTop: 16 }}
                    />
                );
            case 'ready_to_upload':
            case 'ready':
                return (
                    <Alert
                        message="准备上传"
                        description="已准备好开始上传文件分片"
                        type="info"
                        showIcon
                        style={{ marginTop: 16 }}
                    />
                );
            case 'uploading':
                return (
                    <Alert
                        message="正在上传..."
                        description="文件正在分片上传中，请不要关闭页面"
                        type="info"
                        showIcon
                        style={{ marginTop: 16 }}
                    />
                );
            case 'paused':
                return (
                    <Alert
                        message="上传已暂停"
                        description="点击继续按钮可恢复上传"
                        type="warning"
                        showIcon
                        style={{ marginTop: 16 }}
                    />
                );
            case 'completed':
                return (
                    <Alert
                        message="上传完成"
                        description="文件上传成功"
                        type="success"
                        showIcon
                        style={{ marginTop: 16 }}
                    />
                );
            case 'error':
                return (
                    <Alert
                        message="上传失败"
                        description="请检查网络连接后重试"
                        type="error"
                        showIcon
                        style={{ marginTop: 16 }}
                    />
                );
            default:
                return null;
        }
    };

    // 渲染操作按钮
    const renderActionButtons = () => {
        if (!file) return null;

        switch (uploadStatus) {
            case 'idle':
                return (
                    <Space style={{ marginTop: 16, width: '100%', justifyContent: 'center' }}>
                        <Button
                            type="primary"
                            icon={<CloudUploadOutlined />}
                            onClick={handleStartUpload}
                            loading={uploading}
                            size="large"
                        >
                            开始上传
                        </Button>
                        <Button
                            icon={<CloseCircleOutlined />}
                            onClick={() => setFile(null)}
                        >
                            取消选择
                        </Button>
                    </Space>
                );
            
            case 'uploading':
                return (
                    <Space style={{ marginTop: 16, width: '100%', justifyContent: 'center' }}>
                        <Button
                            icon={<PauseCircleOutlined />}
                            onClick={handlePauseUpload}
                            disabled={uploading}
                        >
                            暂停
                        </Button>
                        <Button
                            danger
                            icon={<CloseCircleOutlined />}
                            onClick={handleCancelUpload}
                            disabled={uploading}
                        >
                            取消上传
                        </Button>
                    </Space>
                );
            
            case 'paused':
                return (
                    <Space style={{ marginTop: 16, width: '100%', justifyContent: 'center' }}>
                        <Button
                            type="primary"
                            icon={<PlayCircleOutlined />}
                            onClick={handleResumeUpload}
                        >
                            继续上传
                        </Button>
                        <Button
                            danger
                            icon={<CloseCircleOutlined />}
                            onClick={handleCancelUpload}
                        >
                            取消上传
                        </Button>
                    </Space>
                );
            
            case 'completed':
            case 'error':
                return (
                    <Space style={{ marginTop: 16, width: '100%', justifyContent: 'center' }}>
                        <Button
                            type="primary"
                            onClick={() => {
                                setFile(null);
                                setUploadStatus('idle');
                                setProgress(0);
                            }}
                        >
                            上传新文件
                        </Button>
                    </Space>
                );
            
            default:
                return null;
        }
    };

    return (
        <div>
            <h3>{title}</h3>
            
            {!file ? (
                <Dragger
                    name="file"
                    multiple={false}
                    accept={allowedTypes.map(type => `.${type}`).join(',')}
                    showUploadList={false}
                    beforeUpload={handleFileSelect}
                    style={{ padding: '40px 0' }}
                >
                    <p className="ant-upload-drag-icon">
                        <UploadOutlined />
                    </p>
                    <p className="ant-upload-text">点击或拖拽文件到此处上传</p>
                    <p className="ant-upload-hint">
                        支持 {allowedTypes.join(', ')} 格式，最大 {formatFileSize(maxSize)}
                    </p>
                    <Alert
                        message="大文件上传特性"
                        description={
                            <ul style={{ textAlign: 'left', margin: '10px 0' }}>
                                <li>分片上传：支持大文件分片处理，避免内存溢出</li>
                                <li>断点续传：网络中断后可从断点继续上传</li>
                                <li>并发控制：智能并发管理，提高上传效率</li>
                                <li>进度监控：实时显示上传进度和速度</li>
                            </ul>
                        }
                        type="info"
                        showIcon
                    />
                </Dragger>
            ) : (
                <>
                    {renderFileInfo()}
                    
                    <Progress 
                        percent={progress} 
                        status={
                            uploadStatus === 'error' ? 'exception' : 
                            uploadStatus === 'completed' ? 'success' : 'active'
                        }
                        style={{ marginTop: 16 }}
                    />
                    
                    {renderStats()}
                    {renderStatusAlert()}
                    {renderActionButtons()}
                </>
            )}
        </div>
    );
};

export default BigFileUpload;