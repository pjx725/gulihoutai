// 包含应用中所有接口请求函数的模块
// 每个函数的返回值都是promise
import ajax from './ajax'
import axios from 'axios'
import { message } from 'antd'

const WEATHER_KEY = 'ccc1b875b5a6dab50846b7051d57b035'; // 你的高德Key
const WEATHER_URL = 'https://restapi.amap.com/v3/weather/weatherInfo';

//登录
// export function reqLogin(username,password){
//     return ajax('login', {username, password}, 'POST')
// }
export const reqLogin = (username, password) => ajax('/login', { username, password }, 'POST')

export const reqWeather = async (adcode = '500000') => {
    try {
        // 使用axios直接发起GET请求
        const response = await axios.get(WEATHER_URL, {
            params: { // params选项会让axios自动将对象转换为URL查询字符串
                key: WEATHER_KEY,
                city: adcode,
                extensions: 'base',
                output: 'JSON'
            }
            // 如果需要，可以在这里添加其他axios配置，例如headers、timeout等
            // timeout: 5000,
        });

        const data = response.data; // axios将响应数据放在data字段中

        // 处理高德API的业务逻辑
        if (data.status === '1' && data.lives && data.lives.length > 0) {
            return data.lives[0]; // 成功，返回实时天气数据
        } else {
            // API业务错误（例如key无效、城市码错误）
            console.warn('高德天气API业务异常:', data.info);
            message.warning(`天气获取失败: ${data.info}`); // 使用antd message提示用户
            return null;
        }
    } catch (error) {
        // 处理网络错误、请求超时等异常
        console.error('请求天气接口失败:', error);

        let errorMsg = '网络异常，获取天气失败';
        if (error.response) {
            // 请求已发出，服务器返回了非2xx的状态码
            errorMsg = `服务器错误: ${error.response.status}`;
        } else if (error.request) {
            // 请求已发出，但没有收到响应
            errorMsg = '网络无响应，请检查网络连接';
        } else {
            // 在设置请求时发生了一些事情，触发了一个错误
            errorMsg = `请求配置错误: ${error.message}`;
        }

        message.error(errorMsg); // 使用antd message展示错误
        return null; // 返回null，保证函数总有返回值，不会抛出异常
    }
};

//获取一级/二级分类的列表
export const reqCategorys = (parentId) => {
    return ajax('/manage/category/list', { parentId })
        .then(
            res => {
                if (res.status === 0) {
                    return res.data
                }
                message.warning(res.msg || '获取数据失败，格式错误');
                return [];
            })
        .catch(err => {
            console.error('[reqCategoryList] 请求链异常:', err);
            return []; // 保证始终返回数组
        });
}
//添加分类
export const reqAddCategory = (categoryName, parentId) => ajax('manage/category/add', { categoryName, parentId }, 'POST')
//更新分类
export const reqUpdateCategory = ({ categoryId, categoryName }) => ajax('manage/category/update', { categoryId, categoryName }, 'POST')

//获取商品分页列表
export const reqProducts = (pageNum, pageSize) => ajax('manage/product/list', { pageNum, pageSize })

//搜索商品分页列表
export const reqSearchProducts = ({ pageNum, pageSize, searchName, searchType }) => ajax('manage/product/search', { pageNum, pageSize, [searchType]: searchName })

//获取一个分类
export const reqCategory = (categoryId) => ajax('/manage/category/info', { categoryId })

//更新商品的状态（上架/下架）
export const reqUpdateStatus = (productId, status) => ajax('/manage/product/updateStatus', { productId, status }, 'POST')

// 批量更新商品状态（上架/下架）- 通过循环调用单个接口实现
export const reqBatchUpdateStatus = async (productIds, status) => {
  try {
    // 限制批量操作的数量，避免请求过多
    if (productIds.length > 50) {
      return { 
        status: 1, 
        msg: `批量操作数量过多（${productIds.length}个），请分批操作或联系管理员` 
      };
    }
    
    // 如果没有批量接口，使用Promise.all并行调用单个接口
    const promises = productIds.map(productId => 
      ajax('manage/product/updateStatus', { productId, status }, 'POST')
    );
    
    const results = await Promise.all(promises);
    
    // 检查所有操作是否都成功
    const successCount = results.filter(result => result.status === 0).length;
    const failedCount = results.length - successCount;
    
    if (failedCount === 0) {
      return { 
        status: 0, 
        msg: `成功更新${successCount}个商品状态`,
        data: { successCount, failedCount }
      };
    } else {
      return { 
        status: 1, 
        msg: `${successCount}个成功，${failedCount}个失败`,
        data: { successCount, failedCount }
      };
    }
  } catch (error) {
    console.error('批量更新状态失败:', error);
    return { status: 1, msg: '批量更新状态失败: ' + error.message };
  }
};

// 批量删除商品 - 通过循环调用单个删除接口实现
export const reqBatchDeleteProducts = async (productIds) => {
  try {
    // 限制批量删除的数量，避免请求过多
    if (productIds.length > 30) {
      return { 
        status: 1, 
        msg: `批量删除数量过多（${productIds.length}个），请分批操作` 
      };
    }
    
    // 使用Promise.all并行调用单个删除接口
    const promises = productIds.map(productId => 
      reqDeleteProduct(productId)
    );
    
    const results = await Promise.all(promises);
    
    // 检查所有操作是否都成功
    const successCount = results.filter(result => result.status === 0).length;
    const failedCount = results.length - successCount;
    
    if (failedCount === 0) {
      return { 
        status: 0, 
        msg: `成功删除${successCount}个商品`,
        data: { successCount, failedCount }
      };
    } else {
      return { 
        status: 1, 
        msg: `${successCount}个成功删除，${failedCount}个失败`,
        data: { successCount, failedCount }
      };
    }
  } catch (error) {
    console.error('批量删除失败:', error);
    return { status: 1, msg: '批量删除失败: ' + error.message };
  }
};

// 按分类筛选商品（后端接口暂未实现，目前在前端进行筛选）
// export const reqProductsByCategory = ({ pageNum, pageSize, categoryId }) => ajax('/manage/product/listByCategory', { pageNum, pageSize, categoryId })

// 导出商品到Excel
export const reqExportProducts = (params) => ajax('/manage/product/export', params, 'POST', { responseType: 'blob' })

// 导入商品从Excel
export const reqImportProducts = (formData) => ajax('/manage/product/import', formData, 'POST', {
  headers: {
    'Content-Type': 'multipart/form-data'
  }
})

// 上传文件分片
export const reqUploadChunk = (formData) => ajax('/manage/file/uploadChunk', formData, 'POST', {
  headers: {
    'Content-Type': 'multipart/form-data'
  }
})

// 合并文件分片
export const reqMergeChunks = (params) => ajax('/manage/file/mergeChunks', params, 'POST')

// 检查文件分片上传状态
export const reqCheckUploadStatus = (fileHash) => ajax('/manage/file/checkUploadStatus', { fileHash })

// 添加商品
export const reqAddProduct = (product) => ajax('/manage/product/add', product, 'POST')

// 更新商品
export const reqUpdateProduct = (product) => ajax('/manage/product/update', product, 'POST')

//删除指定名称的图片
export const reqDeleteImg = (name) => ajax('/manage/img/delete', { name }, 'POST')

// 删除单个商品（假设接口存在，路径可能需要调整）
export const reqDeleteProduct = (productId) => ajax('/manage/product/delete', { productId }, 'POST')

//获取所有角色的列表
export const reqRoles = () => ajax('/manage/role/list')

//添加角色
export const reqAddRole = (roleName) => ajax('/manage/role/add', { roleName }, 'POST')

//更新角色
export const reqUpdateRole = (role) => ajax('/manage/role/update', role, 'POST')

//获取所有用户的列表
export const reqUsers = () => ajax('/manage/user/list')

//删除指定用户
export const reqDeleteUser = (userId) => ajax('/manage/user/delete', { userId }, 'POST')

//添加/更新用户
export const reqAddOrUpdateUser = (user) => ajax('/manage/user/' + (user._id ? 'update' : 'add'), user, 'POST')
