/**
 * 大文件分片上传工具类
 * 支持文件切片、并发控制、断点续传、实时进度监控
 */

import { reqUploadChunk, reqMergeChunks, reqCheckUploadStatus } from '../api';

// 默认配置
const DEFAULT_CONFIG = {
    chunkSize: 2 * 1024 * 1024, // 2MB 每个分片大小
    maxConcurrent: 3, // 最大并发数
    maxRetry: 3, // 最大重试次数
    timeout: 30000, // 30秒超时
    useHashVerification: true, // 是否使用哈希验证
    maxHashWorkers: 2, // 最大哈希计算Worker数量
};

/**
 * 哈希计算管理器
 * 负责使用Web Worker计算文件分片的MD5哈希
 */
class HashManager {
    constructor(maxWorkers = 2) {
        this.maxWorkers = maxWorkers;
        this.workers = [];
        this.workerQueue = [];
        this.activeWorkers = 0;
        this.workerReady = false;
        this.initWorkers();
    }

    /**
     * 初始化Web Workers
     */
    initWorkers() {
        if (typeof Worker === 'undefined') {
            console.warn('Web Worker不支持，将使用主线程计算哈希');
            this.workerReady = true;
            return;
        }

        for (let i = 0; i < this.maxWorkers; i++) {
            const worker = new Worker('/hash-worker.js');
            
            worker.onmessage = (event) => {
                this.activeWorkers--;
                this.processWorkerResult(event.data);
                this.processNextTask();
            };

            worker.onerror = (error) => {
                console.error(`Worker ${i} 错误:`, error);
                this.activeWorkers--;
                this.processWorkerResult({
                    type: 'ERROR',
                    payload: { message: 'Worker执行错误' }
                });
                this.processNextTask();
            };

            this.workers.push(worker);
        }

        // 等待所有Worker准备好
        const readyPromises = this.workers.map(worker => {
            return new Promise(resolve => {
                const readyHandler = (event) => {
                    if (event.data.type === 'WORKER_READY') {
                        worker.removeEventListener('message', readyHandler);
                        resolve();
                    }
                };
                worker.addEventListener('message', readyHandler);
            });
        });

        Promise.all(readyPromises).then(() => {
            this.workerReady = true;
        });
    }

    /**
     * 处理Worker返回结果
     * @param {Object} result Worker返回的结果
     */
    processWorkerResult(result) {
        // 这里的结果会通过回调函数传递给调用者
        if (result.type === 'ERROR' && this.errorCallback) {
            this.errorCallback(result.payload);
        }
    }

    /**
     * 处理下一个任务
     */
    processNextTask() {
        if (this.workerQueue.length > 0 && this.activeWorkers < this.maxWorkers) {
            const task = this.workerQueue.shift();
            this.activeWorkers++;
            task.worker.postMessage(task.message);
        }
    }

    /**
     * 计算分片哈希
     * @param {Blob} chunk 文件分片
     * @param {number} chunkIndex 分片索引
     * @returns {Promise<string>} MD5哈希值
     */
    async calculateChunkHash(chunk, chunkIndex) {
        if (!this.workerReady) {
            await new Promise(resolve => setTimeout(resolve, 100));
            return this.calculateChunkHash(chunk, chunkIndex);
        }

        return new Promise((resolve, reject) => {
            const arrayBufferReader = new FileReader();
            
            arrayBufferReader.onload = async () => {
                const arrayBuffer = arrayBufferReader.result;
                
                if (!this.workerReady || this.workers.length === 0) {
                    // 降级方案：在主线程中使用CryptoJS计算
                    try {
                        const CryptoJS = await import('crypto-js');
                        const wordArray = CryptoJS.lib.WordArray.create(arrayBuffer);
                        const hash = CryptoJS.MD5(wordArray);
                        resolve(hash.toString(CryptoJS.enc.Hex));
                    } catch (error) {
                        reject(new Error(`计算分片哈希失败: ${error.message}`));
                    }
                    return;
                }

                const task = {
                    worker: this.workers[this.activeWorkers % this.workers.length],
                    message: {
                        type: 'CALCULATE_CHUNK_HASH',
                        payload: {
                            arrayBuffer: arrayBuffer,
                            chunkIndex: chunkIndex,
                            chunkSize: chunk.size
                        }
                    }
                };

                const messageHandler = (event) => {
                    if (event.data.type === 'CHUNK_HASH_RESULT' && 
                        event.data.payload.chunkIndex === chunkIndex) {
                        task.worker.removeEventListener('message', messageHandler);
                        resolve(event.data.payload.hash);
                    } else if (event.data.type === 'ERROR') {
                        task.worker.removeEventListener('message', messageHandler);
                        reject(new Error(event.data.payload.message));
                    }
                };

                task.worker.addEventListener('message', messageHandler);
                this.workerQueue.push(task);
                this.processNextTask();
            };

            arrayBufferReader.onerror = () => {
                reject(new Error('读取分片数据失败'));
            };

            arrayBufferReader.readAsArrayBuffer(chunk);
        });
    }

    /**
     * 批量计算分片哈希
     * @param {Array<{chunk: Blob, index: number}>} chunks 分片数组
     * @returns {Promise<Array<{index: number, hash: string}>>} 分片哈希结果
     */
    async calculateBatchHashes(chunks) {
        if (!this.workerReady) {
            await new Promise(resolve => setTimeout(resolve, 100));
            return this.calculateBatchHashes(chunks);
        }

        return new Promise((resolve, reject) => {
            const promises = chunks.map(({ chunk, index }) => 
                this.calculateChunkHash(chunk, index).then(hash => ({ index, hash }))
            );
            
            Promise.all(promises)
                .then(results => resolve(results))
                .catch(error => reject(error));
        });
    }

    /**
     * 计算文件标识哈希（分片哈希的拼接哈希，用于断点续传）
     * 注意：这不是文件的真实MD5，而是快速生成的文件唯一标识
     * @param {Array<string>} chunkHashes 所有分片的哈希数组
     * @returns {Promise<string>} 文件标识哈希
     */
    async calculateFileIdentifier(chunkHashes) {
        if (!this.workerReady || this.workers.length === 0) {
            // 降级方案
            try {
                const CryptoJS = await import('crypto-js');
                const combinedHashString = chunkHashes.join('');
                const wordArray = CryptoJS.enc.Utf8.parse(combinedHashString);
                const finalHash = CryptoJS.MD5(wordArray);
                return finalHash.toString(CryptoJS.enc.Hex);
            } catch (error) {
                throw new Error(`计算文件标识失败: ${error.message}`);
            }
        }

        return new Promise((resolve, reject) => {
            const worker = this.workers[0];
            const message = {
                type: 'CALCULATE_FILE_IDENTIFIER',
                payload: { chunkHashes }
            };

            const messageHandler = (event) => {
                if (event.data.type === 'FILE_IDENTIFIER_RESULT') {
                    worker.removeEventListener('message', messageHandler);
                    resolve(event.data.payload.fileIdentifier);
                } else if (event.data.type === 'ERROR') {
                    worker.removeEventListener('message', messageHandler);
                    reject(new Error(event.data.payload.message));
                }
            };

            worker.addEventListener('message', messageHandler);
            worker.postMessage(message);
        });
    }

    /**
     * 计算文件的真实MD5哈希（需要所有分片的ArrayBuffer）
     * 用于最终文件完整性验证，可以与标准MD5工具对比
     * @param {Array<{arrayBuffer: ArrayBuffer, chunkSize: number}>} chunks 所有分片的数据
     * @returns {Promise<string>} 文件的真实MD5哈希
     */
    async calculateRealFileMD5(chunks) {
        if (!this.workerReady || this.workers.length === 0) {
            // 降级方案：合并所有分片数据再计算MD5
            try {
                const CryptoJS = await import('crypto-js');
                // 计算总大小
                const totalSize = chunks.reduce((sum, chunk) => sum + chunk.chunkSize, 0);
                const buffer = new Uint8Array(totalSize);
                let offset = 0;
                
                // 合并所有分片数据
                for (const chunkData of chunks) {
                    const chunkBytes = new Uint8Array(chunkData.arrayBuffer);
                    buffer.set(chunkBytes, offset);
                    offset += chunkBytes.length;
                }
                
                // 计算完整文件的MD5
                const wordArray = CryptoJS.lib.WordArray.create(buffer);
                const realFileHash = CryptoJS.MD5(wordArray);
                return realFileHash.toString(CryptoJS.enc.Hex);
            } catch (error) {
                throw new Error(`计算文件真实MD5失败: ${error.message}`);
            }
        }

        return new Promise((resolve, reject) => {
            const worker = this.workers[0];
            const message = {
                type: 'CALCULATE_REAL_FILE_MD5',
                payload: { chunks }
            };

            const messageHandler = (event) => {
                if (event.data.type === 'REAL_FILE_MD5_RESULT') {
                    worker.removeEventListener('message', messageHandler);
                    resolve(event.data.payload.realFileMD5);
                } else if (event.data.type === 'ERROR') {
                    worker.removeEventListener('message', messageHandler);
                    reject(new Error(event.data.payload.message));
                }
            };

            worker.addEventListener('message', messageHandler);
            worker.postMessage(message);
        });
    }

    /**
     * 销毁所有Worker
     */
    destroy() {
        this.workers.forEach(worker => worker.terminate());
        this.workers = [];
        this.workerQueue = [];
        this.activeWorkers = 0;
        this.workerReady = false;
    }
}

/**
 * 文件分片上传管理器
 * 负责文件的切片、上传调度、断点续传、进度监控、合并请求
 */
class FileUploadManager {
    constructor(config = {}) {
        this.config = { ...DEFAULT_CONFIG, ...config };
        this.file = null;
        this.fileIdentifier = null;    // 文件标识哈希（用于断点续传）
        this.realFileMD5 = null;       // 文件的真实MD5哈希（用于完整性验证）
        this.chunkHashes = new Map(); // 分片索引 -> 分片哈希
        this.chunkData = new Map();   // 分片索引 -> 分片数据（用于计算真实MD5）
        this.totalChunks = 0;
        this.uploadedChunks = new Set();  // 已成功上传的分片索引
        this.uploading = false;
        this.progress = 0;
        this.hashProgress = 0; // 哈希计算进度
        this.onProgress = null;
        this.onComplete = null;
        this.onError = null;
        this.abortController = null;
        this.concurrentQueue = [];  // 待上传的分片队列
        this.activeUploads = 0;  // 正在执行中的分片上传请求的数量，已经发出但尚未收到响应的分片
        
        // 初始化哈希管理器
        this.hashManager = new HashManager(this.config.maxHashWorkers);
    }

    /**
     * 计算文件的哈希信息（包括文件标识和真实MD5）
     * @param {File} file 文件对象
     * @returns {Promise<{fileIdentifier: string, realFileMD5: string}>} 文件的哈希信息
     */
    async calculateFileHashes(file) {
        if (!this.config.useHashVerification) {
            // 如果不使用哈希验证，使用简单标识
            const identifier = `${file.name}_${file.size}_${file.lastModified}`;
            let hash = 0;
            for (let i = 0; i < identifier.length; i++) {
                const char = identifier.charCodeAt(i);
                hash = ((hash << 5) - hash) + char;
                hash = hash & hash;
            }
            const fileIdentifier = Math.abs(hash).toString(16);
            return { fileIdentifier, realFileMD5: fileIdentifier }; // 没有真实MD5，使用相同值
        }
        
        try {
            // 切片文件
            const chunks = this.sliceFile(file);
            this.totalChunks = chunks.length;
            
            // 更新进度，显示哈希计算中
            if (this.onProgress) {
                this.onProgress({
                    progress: 0,
                    uploaded: 0,
                    total: this.totalChunks,
                    uploadedChunks: [],
                    status: 'calculating_hashes',
                    hashProgress: 0,
                    message: '正在计算文件分片哈希...'
                });
            }
            
            // 批量计算所有分片哈希，并存储分片数据
            const chunkPromises = [];
            for (let i = 0; i < chunks.length; i++) {
                const chunk = chunks[i];
                chunkPromises.push(this.calculateChunkHashWithData(chunk, i));
            }
            
            // 等待所有分片哈希计算完成
            await Promise.all(chunkPromises);
            
            // 收集所有分片哈希（按顺序排序）
            const allChunkHashes = Array.from(this.chunkHashes.entries())
                .sort(([indexA], [indexB]) => indexA - indexB)
                .map(([_, hash]) => hash);
            
            // 1. 计算文件标识哈希（用于断点续传）
            this.fileIdentifier = await this.hashManager.calculateFileIdentifier(allChunkHashes);
            
            // 2. 计算文件的真实MD5（用于完整性验证）
            const chunkDataForMD5 = Array.from(this.chunkData.entries())
                .sort(([indexA], [indexB]) => indexA - indexB)
                .map(([_, data]) => data);
            this.realFileMD5 = await this.hashManager.calculateRealFileMD5(chunkDataForMD5);
            
            // 哈希计算完成，更新进度
            this.hashProgress = 100;
            if (this.onProgress) {
                this.onProgress({
                    progress: 0,
                    uploaded: 0,
                    total: this.totalChunks,
                    uploadedChunks: [],
                    status: 'hashes_calculated',
                    hashProgress: this.hashProgress,
                    fileIdentifier: this.fileIdentifier,
                    realFileMD5: this.realFileMD5,
                    message: '文件哈希计算完成'
                });
            }
            
            return {
                fileIdentifier: this.fileIdentifier,
                realFileMD5: this.realFileMD5
            };
        } catch (error) {
            console.error('计算文件哈希失败:', error);
            // 降级到简单哈希
            const identifier = `${file.name}_${file.size}_${file.lastModified}`;
            let hash = 0;
            for (let i = 0; i < identifier.length; i++) {
                const char = identifier.charCodeAt(i);
                hash = ((hash << 5) - hash) + char;
                hash = hash & hash;
            }
            const fileIdentifier = Math.abs(hash).toString(16);
            return { fileIdentifier, realFileMD5: fileIdentifier };
        }
    }
    
    /**
     * 计算分片哈希并存储分片数据
     * @param {Blob} chunk 分片数据
     * @param {number} index 分片索引
     * @returns {Promise<void>}
     */
    async calculateChunkHashWithData(chunk, index) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();
            
            reader.onload = async () => {
                try {
                    const arrayBuffer = reader.result;
                    
                    // 计算分片哈希
                    const chunkHash = await this.hashManager.calculateChunkHash(chunk, index);
                    
                    // 存储分片哈希
                    this.chunkHashes.set(index, chunkHash);
                    
                    // 存储分片数据（用于计算真实MD5）
                    this.chunkData.set(index, {
                        arrayBuffer: arrayBuffer,
                        chunkSize: chunk.size
                    });
                    
                    // 更新哈希计算进度
                    this.hashProgress = ((index + 1) / this.totalChunks) * 100;
                    if (this.onProgress) {
                        this.onProgress({
                            progress: 0,
                            uploaded: 0,
                            total: this.totalChunks,
                            uploadedChunks: [],
                            status: 'calculating_hashes',
                            hashProgress: this.hashProgress,
                            calculatedHashes: index + 1,
                            message: `正在计算分片哈希 (${index + 1}/${this.totalChunks})`
                        });
                    }
                    
                    resolve();
                } catch (error) {
                    reject(error);
                }
            };
            
            reader.onerror = () => {
                reject(new Error('读取分片数据失败'));
            };
            
            reader.readAsArrayBuffer(chunk);
        });
    }

    /**
     * 检查文件上传状态
     * 调用后端接口，获取指定文件标识对应的已成功上传的分片索引数组
     * @param {string} fileIdentifier 文件标识哈希
     * @returns {Promise<Array>} 已上传的分片索引数组
     */
    async checkUploadStatus(fileIdentifier) {
        try {
            const result = await reqCheckUploadStatus(fileIdentifier);
            if (result.status === 0 && result.data) {
                return result.data.uploadedChunks || [];  //已上传的分片索引，如 [0,1,2]，若该字段缺失则返回空数组 []
            }
            return [];
        } catch (error) {
            console.warn('检查上传状态失败:', error);
            return [];
        }
    }

    /**
     * 切片文件
     * @param {File} file 文件对象
     * @returns {Array<Blob>} 分片数组
     */
    sliceFile(file) {
        const { chunkSize } = this.config;
        const chunks = [];  //存储所有分片的数组
        let start = 0;  //当前切片的起始字节位置

        while (start < file.size) {
            const end = Math.min(start + chunkSize, file.size); //计算当前分片的结束位置
            const chunk = file.slice(start, end);
            chunks.push(chunk);
            start = end;
        }

        return chunks;
    }

    /**
     * 上传单个分片
     * 支持超时控制，失败重传
     * @param {Blob} chunk 分片数据
     * @param {number} index 分片索引
     * @param {string} fileIdentifier 文件标识哈希
     * @param {string} fileName 文件名
     * @returns {Promise<void>}
     */
    async uploadChunk(chunk, index, fileIdentifier, fileName, retryCount = 0) {
        const formData = new FormData();
        formData.append('file', chunk);
        formData.append('chunkIndex', index);
        formData.append('totalChunks', this.totalChunks);
        formData.append('fileIdentifier', fileIdentifier);  // 使用文件标识
        if (this.realFileMD5) {
            formData.append('realFileMD5', this.realFileMD5);  // 添加真实MD5
        }
        formData.append('fileName', fileName);
        formData.append('chunkSize', chunk.size);
        
        // 添加分片哈希验证
        if (this.config.useHashVerification && this.chunkHashes.has(index)) {
            const chunkHash = this.chunkHashes.get(index);
            formData.append('chunkHash', chunkHash);
            formData.append('chunkHashAlgorithm', 'MD5');
        }

        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), this.config.timeout);

            await reqUploadChunk(formData, {
                signal: controller.signal
            });

            clearTimeout(timeoutId);
            this.uploadedChunks.add(index);
            this.updateProgress();
        } catch (error) {
            if (retryCount < this.config.maxRetry) {
                console.log(`分片 ${index} 上传失败，第 ${retryCount + 1} 次重试`);
                return this.uploadChunk(chunk, index, fileIdentifier, fileName, retryCount + 1);
            } else {
                throw new Error(`分片 ${index} 上传失败: ${error.message}`);
            }
        }
    }

    /**
     * 控制并发上传
     */
    async controlConcurrentUpload() {
        while (this.concurrentQueue.length > 0 && this.activeUploads < this.config.maxConcurrent) {
            const { chunk, index, fileIdentifier, fileName } = this.concurrentQueue.shift();
            this.activeUploads++;

            this.uploadChunk(chunk, index, fileIdentifier, fileName)
                .then(() => {
                    this.activeUploads--;
                    this.controlConcurrentUpload();
                })
                .catch(error => {
                    this.activeUploads--;
                    this.handleError(error);
                });
        }

        // 检查是否全部完成
        if (this.concurrentQueue.length === 0 && this.activeUploads === 0) {
            this.mergeChunks();
        }
    }

    /**
     * 合并分片
     */
    async mergeChunks() {
        try {
            const params = {
                fileIdentifier: this.fileIdentifier,
                realFileMD5: this.realFileMD5,  // 添加真实MD5用于最终验证
                fileName: this.file.name,
                totalChunks: this.totalChunks,
                chunkSize: this.config.chunkSize
            };

            const result = await reqMergeChunks(params);
            
            if (result.status === 0) {
                this.progress = 100;
                this.updateProgress();
                this.onComplete && this.onComplete(result.data);
            } else {
                throw new Error(result.msg || '合并文件失败');
            }
        } catch (error) {
            this.handleError(error);
        }
    }

    /**
     * 更新上传进度
     */
    updateProgress() {
        const uploadedCount = this.uploadedChunks.size;
        const chunkProgress = (uploadedCount / this.totalChunks) * 100;
        
        // 合并阶段占10%进度
        this.progress = Math.min(90, chunkProgress);
        
        if (this.onProgress) {
            const progressData = {
                progress: this.progress,
                uploaded: uploadedCount,
                total: this.totalChunks,
                uploadedChunks: Array.from(this.uploadedChunks)
            };
            
            // 添加哈希相关信息
            if (this.config.useHashVerification) {
                progressData.hashProgress = this.hashProgress;
                progressData.useHashVerification = true;
                
                if (this.fileIdentifier) {
                    progressData.fileIdentifier = this.fileIdentifier;
                }
                if (this.realFileMD5) {
                    progressData.realFileMD5 = this.realFileMD5;
                }
                
                if (this.chunkHashes.size > 0) {
                    progressData.calculatedHashes = this.chunkHashes.size;
                }
            }
            
            this.onProgress(progressData);
        }
    }

    /**
     * 处理错误
     * @param {Error} error 错误对象
     */
    handleError(error) {
        this.uploading = false;
        if (this.onError) {
            this.onError(error);
        }
        console.error('上传失败:', error);
    }

    /**
     * 开始上传文件
     * @param {File} file 文件对象
     * @param {Object} callbacks 回调函数
     */
    async upload(file, callbacks = {}) {
        if (this.uploading) {
            throw new Error('已有文件正在上传');
        }

        try {
            this.file = file;
            this.onProgress = callbacks.onProgress;
            this.onComplete = callbacks.onComplete;
            this.onError = callbacks.onError;
            this.uploading = true;
            this.progress = 0;
            this.hashProgress = 0;
            this.abortController = new AbortController();

            // 1. 计算文件的哈希信息（包括文件标识和真实MD5）
            if (this.onProgress) {
                this.onProgress({
                    progress: 0,
                    uploaded: 0,
                    total: 0,
                    uploadedChunks: [],
                    status: 'calculating_hashes',
                    hashProgress: 0,
                    message: '正在计算文件哈希...'
                });
            }
            
            const { fileIdentifier, realFileMD5 } = await this.calculateFileHashes(file);
            this.fileIdentifier = fileIdentifier;
            this.realFileMD5 = realFileMD5;
            
            // 2. 检查上传状态（断点续传）
            if (this.onProgress) {
                this.onProgress({
                    progress: 0,
                    uploaded: 0,
                    total: this.totalChunks,
                    uploadedChunks: [],
                    status: 'checking_upload_status',
                    hashProgress: this.hashProgress
                });
            }
            
            const uploadedChunks = await this.checkUploadStatus(this.fileIdentifier);
            this.uploadedChunks = new Set(uploadedChunks);
            
            // 3. 切片文件（如果之前没有切片）
            if (this.totalChunks === 0) {
                const chunks = this.sliceFile(file);
                this.totalChunks = chunks.length;
            }
            
            // 4. 构建上传队列（排除已上传的分片）
            this.concurrentQueue = [];
            // 注意：这里我们不需要重新切片，因为calculateFileHash已经处理了切片
            
            // 创建上传任务（模拟分片，实际分片数据在calculateFileHash中已经处理）
            for (let index = 0; index < this.totalChunks; index++) {
                if (!this.uploadedChunks.has(index)) {
                    // 获取分片数据（从文件中切片）
                    const start = index * this.config.chunkSize;
                    const end = Math.min(start + this.config.chunkSize, file.size);
                    const chunk = file.slice(start, end);
                    
                    this.concurrentQueue.push({
                        chunk,
                        index,
                        fileIdentifier: this.fileIdentifier,
                        fileName: file.name
                    });
                }
            }

            // 5. 更新进度，显示准备上传
            if (this.onProgress) {
                this.onProgress({
                    progress: 0,
                    uploaded: this.uploadedChunks.size,
                    total: this.totalChunks,
                    uploadedChunks: Array.from(this.uploadedChunks),
                    status: 'ready_to_upload',
                    hashProgress: this.hashProgress,
                    pendingChunks: this.concurrentQueue.length
                });
            }

            // 6. 开始并发上传
            await this.controlConcurrentUpload();

        } catch (error) {
            this.handleError(error);
        }
    }

    /**
     * 暂停上传
     */
    pause() {
        if (this.abortController) {
            this.abortController.abort();
        }
        this.uploading = false;
    }

    /**
     * 恢复上传
     */
    resume() {
        if (this.file && !this.uploading) {
            this.uploading = true;
            this.controlConcurrentUpload();
        }
    }

    /**
     * 取消上传
     */
    cancel() {
        this.pause();
        this.file = null;
        this.fileIdentifier = null;
        this.realFileMD5 = null;
        this.chunkHashes.clear();
        this.chunkData.clear();
        this.uploadedChunks.clear();
        this.concurrentQueue = [];
        this.progress = 0;
        this.hashProgress = 0;
        this.updateProgress();
    }
    
    /**
     * 销毁资源
     */
    destroy() {
        this.cancel();
        if (this.hashManager) {
            this.hashManager.destroy();
        }
        this.hashManager = null;
    }
}

/**
 * 工厂函数
 * 创建上传管理器实例
 * @param {Object} config 配置项
 * @returns {FileUploadManager} 上传管理器实例
 */
export const createUploadManager = (config = {}) => {
    return new FileUploadManager(config);
};

/**
 * 格式文件大小
 * @param {number} bytes 字节数
 * @returns {string} 格式化后的文件大小
 */
export const formatFileSize = (bytes) => {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB', 'TB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

/**
 * 获取文件扩展名
 * @param {string} fileName 文件名
 * @returns {string} 文件扩展名
 */
export const getFileExtension = (fileName) => {
    return fileName.slice((fileName.lastIndexOf('.') - 1 >>> 0) + 2).toLowerCase();
};

/**
 * 验证文件类型
 * @param {File} file 文件对象
 * @param {Array<string>} allowedTypes 允许的文件类型
 * @returns {boolean} 是否验证通过
 */
export const validateFileType = (file, allowedTypes = []) => {
    if (allowedTypes.length === 0) return true;
    
    const extension = getFileExtension(file.name);
    return allowedTypes.includes(extension);
};

/**
 * 验证文件大小
 * @param {File} file 文件对象
 * @param {number} maxSize 最大文件大小（字节）
 * @returns {boolean} 是否验证通过
 */
export const validateFileSize = (file, maxSize) => {
    return file.size <= maxSize;
};