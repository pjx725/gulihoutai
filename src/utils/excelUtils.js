/**
 * Excel导入导出工具类
 * 支持复杂嵌套表头解析与数据校验
 */

import * as XLSX from 'xlsx';

/**
 * 导出商品数据到Excel
 * @param {Array} products 商品列表
 * @param {Array} categories 分类列表
 * @returns {Blob} Excel文件Blob
 */
export const exportProductsToExcel = (products, categories) => {
    // 创建复杂嵌套表头
    const headers = [
        ['商品基本信息', '', '', '', '商品详细信息', '', '', ''],
        ['商品ID', '商品名称', '商品分类', '价格(元)', '描述', '状态', '创建时间', '更新时间']
    ];
    
    // 转换数据
    const data = products.map(product => [
        product._id,
        product.name,
        getCategoryName(product.categoryId, categories),
        product.price,
        product.desc || '',
        product.status === 1 ? '在售' : '已下架',
        formatDate(product.createdAt),
        formatDate(product.updatedAt)
    ]);
    
    // 创建工作簿
    const wb = XLSX.utils.book_new();
    
    // 创建工作表
    const ws = XLSX.utils.aoa_to_sheet([...headers, ...data]);//二维数组
    
    // 设置列宽
    const colWidths = [
        { wch: 30 }, // 商品ID
        { wch: 25 }, // 商品名称
        { wch: 20 }, // 商品分类
        { wch: 15 }, // 价格
        { wch: 40 }, // 描述
        { wch: 10 }, // 状态
        { wch: 20 }, // 创建时间
        { wch: 20 }  // 更新时间
    ];
    ws['!cols'] = colWidths;
    
    // 合并表头单元格
    ws['!merges'] = [
        // 合并第一行的商品基本信息区域 (A1:D1)
        { s: { r: 0, c: 0 }, e: { r: 0, c: 3 } },
        // 合并第一行的商品详细信息区域 (E1:H1)
        { s: { r: 0, c: 4 }, e: { r: 0, c: 7 } }
    ];
    
    // 添加到工作簿
    XLSX.utils.book_append_sheet(wb, ws, '商品列表');
    
    // 生成Excel文件
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });//XLSX.write 将工作簿写入为 array 类型的字节流
    const blob = new Blob([wbout], { type: 'application/octet-stream' });//再包装成 Blob 对象返回（二进制大对象）
    
    return blob;
};

/**
 * 从Excel导入商品数据
 * @param {File} file Excel文件
 * @returns {Promise<Array>} 解析后的商品数据数组
 */
export const importProductsFromExcel = async (file) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        
        reader.onload = (e) => {
            try {
                //读取完成后，将 ArrayBuffer 转换为 Uint8Array，并调用 XLSX.read 解析工作簿
                const data = new Uint8Array(e.target.result);
                const workbook = XLSX.read(data, { type: 'array' });
                
                // 获取第一个工作表
                const worksheet = workbook.Sheets[workbook.SheetNames[0]];
                
                // 将工作表转换为JSON，跳过表头
                const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
                    header: 1,
                    range: 2 // 跳过前两行表头
                });
                
                // 数据验证和转换
                const products = jsonData.map((row, index) => {
                    // 数据校验
                    validateRow(row, index);
                    
                    return {
                        name: row[1] || '',
                        categoryName: row[2] || '',
                        price: parseFloat(row[3]) || 0,
                        desc: row[4] || '',
                        status: row[5] === '在售' ? 1 : 2,
                        // 其他字段可以根据需要添加
                    };
                }).filter(product => product.name); // 过滤掉空行
                
                resolve(products);
            } catch (error) {
                reject(new Error(`Excel解析失败: ${error.message}`));
            }
        };
        
        reader.onerror = () => {
            reject(new Error('文件读取失败'));
        };
        
        reader.readAsArrayBuffer(file);
    });
};

/**
 * 数据行校验
 * @param {Array} row 数据行
 * @param {number} rowIndex 行索引
 */
const validateRow = (row, rowIndex) => {
    const line = rowIndex + 3; // 加上表头行数
    
    // 检查必填字段
    if (!row[1]) {
        throw new Error(`第${line}行: 商品名称为必填项`);
    }
    
    if (!row[2]) {
        throw new Error(`第${line}行: 商品分类为必填项`);
    }
    
    // 价格校验
    const price = parseFloat(row[3]);
    if (isNaN(price) || price < 0) {
        throw new Error(`第${line}行: 价格必须是有效数字且不能为负数`);
    }
    
    // 状态校验
    const status = row[5];
    if (status && !['在售', '已下架'].includes(status)) {
        throw new Error(`第${line}行: 状态必须是"在售"或"已下架"`);
    }
};

/**
 * 根据分类ID获取分类名称
 * @param {string} categoryId 分类ID
 * @param {Array} categories 分类列表
 * @returns {string} 分类名称
 */
const getCategoryName = (categoryId, categories) => {
    if (!categoryId || !categories) return '';
    const category = categories.find(cat => cat._id === categoryId);
    return category ? category.name : '';
};

/**
 * 格式化日期
 * @param {string|Date} date 日期
 * @returns {string} 格式化后的日期字符串
 */
const formatDate = (date) => {
    if (!date) return '';
    const d = new Date(date);
    return d.toLocaleString('zh-CN', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
    });
};

/**
 * 生成导入模板
 * @returns {Blob} 模板Excel文件
 */
export const generateImportTemplate = () => {
    const headers = [
        ['商品导入模板', '', '', '', '', '', '', ''],
        ['※重要提示：请严格按照此模板格式填写，不要修改表头结构', '', '', '', '', '', '', ''],
        ['商品ID', '商品名称', '商品分类', '价格(元)', '描述', '状态', '创建时间', '更新时间'],
        ['(自动生成)', '必填，字符串', '必填，字符串', '必填，数字', '选填，字符串', '在售/已下架', '(自动生成)', '(自动生成)']
    ];
    
    const exampleData = [
        ['', 'iPhone 15 Pro', '手机数码', 8999, '苹果最新旗舰手机', '在售', '', ''],
        ['', '小米电视65寸', '家用电器', 4999, '4K超高清智能电视', '在售', '', '']
    ];
    
    const wb = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([...headers, ...exampleData]);
    
    // 设置列宽
    ws['!cols'] = [
        { wch: 30 }, { wch: 25 }, { wch: 20 }, { wch: 15 },
        { wch: 40 }, { wch: 10 }, { wch: 20 }, { wch: 20 }
    ];
    
    // 合并单元格
    ws['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 7 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 7 } }
    ];
    
    XLSX.utils.book_append_sheet(wb, ws, '导入模板');
    
    const wbout = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    return new Blob([wbout], { type: 'application/octet-stream' });
};

/**
 * 保存文件到本地
 * @param {Blob} blob 文件Blob对象
 * @param {string} filename 文件名
 */
export const saveAs = (blob, filename) => {
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.URL.revokeObjectURL(url);
};