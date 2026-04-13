/**
 * MD5哈希计算Web Worker
 * 用于在后台线程中计算文件分片的MD5哈希
 */

// 导入CryptoJS（通过importScripts加载）
importScripts('https://cdnjs.cloudflare.com/ajax/libs/crypto-js/4.2.0/crypto-js.min.js');

/**
 * 计算Blob数据的MD5哈希
 * @param {ArrayBuffer} arrayBuffer 分片数据的ArrayBuffer
 * @returns {string} MD5哈希字符串
 */
function calculateChunkHash(arrayBuffer) {
    try {
        // 将ArrayBuffer转换为WordArray（CryptoJS需要的格式）
        const wordArray = CryptoJS.lib.WordArray.create(arrayBuffer);
        // 计算MD5哈希
        const hash = CryptoJS.MD5(wordArray);
        // 返回十六进制字符串
        return hash.toString(CryptoJS.enc.Hex);
    } catch (error) {
        console.error('计算分片哈希失败:', error);
        throw error;
    }
}

/**
 * 计算文件的唯一标识哈希（分片哈希拼接再哈希，用于断点续传标识）
 * 注意：这不是文件的真实MD5，而是快速生成的文件唯一标识
 * @param {Array<string>} chunkHashes 所有分片的哈希数组
 * @returns {string} 文件标识哈希
 */
function calculateFileIdentifier(chunkHashes) {
    try {
        // 将所有分片哈希拼接成一个字符串
        const combinedHashString = chunkHashes.join('');
        // 计算最终文件标识
        const wordArray = CryptoJS.enc.Utf8.parse(combinedHashString);
        const finalHash = CryptoJS.MD5(wordArray);
        return finalHash.toString(CryptoJS.enc.Hex);
    } catch (error) {
        console.error('计算文件标识失败:', error);
        throw error;
    }
}

/**
 * 计算完整文件的真实MD5哈希（需要所有分片的ArrayBuffer）
 * @param {Array<{arrayBuffer: ArrayBuffer, chunkSize: number}>} chunks 所有分片的数据
 * @returns {string} 文件的真实MD5哈希
 */
function calculateRealFileMD5(chunks) {
    try {
        // 将所有分片数据合并计算真正的文件MD5
        const totalSize = chunks.reduce((sum, chunk) => sum + chunk.chunkSize, 0);
        const buffer = new Uint8Array(totalSize);
        let offset = 0;
        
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
        console.error('计算文件真实MD5失败:', error);
        throw error;
    }
}

// Worker消息处理
self.addEventListener('message', async (event) => {
    const { type, payload } = event.data;
    
    try {
        switch (type) {
            case 'CALCULATE_CHUNK_HASH':
                // 计算单个分片哈希
                const chunkHash = calculateChunkHash(payload.arrayBuffer);
                self.postMessage({
                    type: 'CHUNK_HASH_RESULT',
                    payload: {
                        chunkIndex: payload.chunkIndex,
                        hash: chunkHash,
                        chunkSize: payload.chunkSize
                    }
                });
                break;
                
            case 'CALCULATE_FILE_IDENTIFIER':
                // 计算文件标识哈希（用于断点续传）
                const fileIdentifier = calculateFileIdentifier(payload.chunkHashes);
                self.postMessage({
                    type: 'FILE_IDENTIFIER_RESULT',
                    payload: {
                        fileIdentifier: fileIdentifier,
                        chunkHashes: payload.chunkHashes
                    }
                });
                break;
                
            case 'CALCULATE_REAL_FILE_MD5':
                // 计算文件的真实MD5哈希（用于最终完整性验证）
                const realFileMD5 = calculateRealFileMD5(payload.chunks);
                self.postMessage({
                    type: 'REAL_FILE_MD5_RESULT',
                    payload: {
                        realFileMD5: realFileMD5,
                        totalSize: payload.chunks.reduce((sum, chunk) => sum + chunk.chunkSize, 0)
                    }
                });
                break;
                
            case 'CALCULATE_BATCH_HASHES':
                // 批量计算分片哈希
                const batchResults = [];
                for (const chunkData of payload.chunks) {
                    const hash = calculateChunkHash(chunkData.arrayBuffer);
                    batchResults.push({
                        chunkIndex: chunkData.chunkIndex,
                        hash: hash,
                        chunkSize: chunkData.chunkSize
                    });
                }
                self.postMessage({
                    type: 'BATCH_HASH_RESULT',
                    payload: {
                        results: batchResults
                    }
                });
                break;
                
            default:
                throw new Error(`未知的消息类型: ${type}`);
        }
    } catch (error) {
        self.postMessage({
            type: 'ERROR',
            payload: {
                message: error.message,
                stack: error.stack
            }
        });
    }
});

// 通知主线程Worker已准备好
self.postMessage({ type: 'WORKER_READY' });