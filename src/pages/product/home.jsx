import { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, Select, Button, Input, Table, message, Space, Modal } from 'antd'
import { PlusOutlined, ExportOutlined, ImportOutlined, CloudUploadOutlined } from '@ant-design/icons';

import LinkButton from '../../components/link-button'
import ImportModal from '../../components/excel/ImportModal'
import { 
    reqProducts, 
    reqSearchProducts, 
    reqUpdateStatus,
    reqCategorys,
    reqBatchUpdateStatus,
    reqBatchDeleteProducts
} from '../../api'

import { PAGE_SIZE } from '../../utils/constants'
import { exportProductsToExcel } from '../../utils/excelUtils'
/*
Product的默认子路由组件
*/
const { Option } = Select
export default function ProductHome() {
    const navigate = useNavigate()
    const [products, setProducts] = useState([])
    const [pageNum, setPageNum] = useState(1)
    const [total, setTotal] = useState(0) //商品的总数量
    const [loading, setLoading] = useState(false) // 添加loading状态
    const [searchName, setSearchName] = useState('')//搜索的关键字
    const [searchType, setSearchType] = useState('productName')//根据哪个字段搜索
    const [categories, setCategories] = useState([]) // 分类列表
    const [selectedCategory, setSelectedCategory] = useState('all') // 选中的分类ID
    const [selectedRowKeys, setSelectedRowKeys] = useState([]) // 选中行的key
    const [batchLoading, setBatchLoading] = useState(false) // 批量操作loading
    const [importModalVisible, setImportModalVisible] = useState(false) // 导入模态框显示状态
    const [allProducts, setAllProducts] = useState([]) // 存储所有商品数据用于前端筛选
    const [allProductsLoaded, setAllProductsLoaded] = useState(false) // 是否已加载所有商品

    const handleSearch = () => {
        setPageNum(1) // 重置到第一页
        // 这里不需要调用 getProducts，因为 useEffect 会监听 pageNum 变化
    }

    // 获取分类列表
    const getCategories = useCallback(async () => {
        try {
            const data = await reqCategorys('0'); // 获取一级分类
            setCategories(data || []);
        } catch (error) {
            console.error('加载分类失败:', error);
        }
    }, []);

    useEffect(() => {
        getCategories();
    }, [getCategories]);

    // 导入导出函数
    const handleExport = async () => {
        try {
            // 前端生成Excel文件
            const blob = exportProductsToExcel(products, categories);
            
            // 创建下载链接
            const url = window.URL.createObjectURL(blob);//创建一个指向 blob（二进制数据对象）的临时 URL，返回一个字符串（如 blob:http://...）。这个 URL 可以在浏览器中像普通文件链接一样使用。
            const link = document.createElement('a');//动态创建一个 <a> 链接元素（超链接）。
            link.href = url;//将刚才生成的临时 URL 赋值给链接的 href 属性，使其指向要下载的文件数据。
            link.download = `商品列表_${new Date().getTime()}.xlsx`;  //指定下载时保存的文件名，有了 download` 属性，点击链接将触发下载而不是导航。
            document.body.appendChild(link);//将创建的链接元素临时添加到页面的 <body> 中，使其成为 DOM 的一部分，这样才能模拟点击。
            link.click();  //以编程方式触发链接的点击事件，浏览器开始下载文件。
            document.body.removeChild(link);//下载启动后立即从 DOM 中移除刚才临时添加的链接元素，保持页面干净。
            window.URL.revokeObjectURL(url);//释放通过 createObjectURL 创建的临时 URL，告诉浏览器不再需要该内存中的文件引用，避免内存泄漏。
            
            message.success(`成功导出 ${products.length} 条商品数据`);
        } catch (error) {
            console.error('导出失败:', error);
            message.error('导出失败: ' + error.message);
        }
    };

    const handleImport = () => {
        setImportModalVisible(true);
    };

    const handleImportSuccess = (importedData) => {
        message.success(`成功导入 ${importedData.length} 条商品数据`);
        setImportModalVisible(false);
        // 刷新商品列表
        getProducts();
    };

    const title = (
        <Space>
            <Select
                value={selectedCategory}
                style={{ width: 180 }}
                onChange={value => {
                    setSelectedCategory(value);
                    setPageNum(1);
                }}
                placeholder="选择分类"
            >
                <Option value='all'>全部商品</Option>
                {categories.map(category => (
                    <Option key={category._id} value={category._id}>
                        {category.name}
                    </Option>
                ))}
            </Select>
            <Select
                value={searchType}
                style={{ width: 150 }}
                onChange={value => setSearchType(value)}
            >
                <Option value='productName'>按名称搜索</Option>
                <Option value='productDesc'>按描述搜索</Option>
            </Select>
            <Input
                placeholder='关键字'
                style={{ width: 150 }}
                value={searchName}
                onChange={e => setSearchName(e.target.value)}
                onPressEnter={handleSearch}
            />
            <Button type='primary' onClick={handleSearch}>搜索</Button>
        </Space>
    )
    const extra = (
        <Space>
            <Button type='primary' onClick={() => { navigate('/product/addupdate') }}>
                <PlusOutlined />
                添加商品
            </Button>
            <Button onClick={() => navigate('/product/upload')} icon={<CloudUploadOutlined />}>
                批量上传
            </Button>
            <Button onClick={handleExport} icon={<ExportOutlined />}>
                导出
            </Button>
            <Button onClick={handleImport} icon={<ImportOutlined />}>
                导入
            </Button>
        </Space>
    )

    // 加载所有商品数据（用于前端筛选）
    const loadAllProducts = useCallback(async () => {
        try {
            // 获取第一页数据，并尝试获取总条数
            const result = await reqProducts(1, 1000); // 获取较大数量的数据用于前端筛选
            if (result.status === 0) {
                const { list } = result.data;
                setAllProducts(list || []);
                setAllProductsLoaded(true);
            }
        } catch (error) {
            console.error('加载商品数据失败:', error);
        }
    }, []);

    // 初始化时加载所有商品
    useEffect(() => {
        if (!allProductsLoaded) {
            loadAllProducts();
        }
    }, [allProductsLoaded, loadAllProducts]);

    const getProducts = useCallback(async () => {
        try {
            setLoading(true);
            let result;
            
            // 如果搜索关键字有值，说明我们要做搜索分页（使用后端搜索）
            if (searchName) {
                result = await reqSearchProducts({ pageNum, pageSize: PAGE_SIZE, searchName, searchType });
                
                if (result.status === 0) {
                    const { total, list } = result.data;
                    
                    // 前端分类筛选（如果同时有搜索和分类筛选）
                    let filteredList = list;
                    if (selectedCategory !== 'all') {
                        filteredList = list.filter(product => 
                            product.categoryId === selectedCategory || 
                            product.pCategoryId === selectedCategory
                        );
                    }
                    
                    setTotal(selectedCategory !== 'all' ? filteredList.length : total);
                    setProducts(filteredList);
                } else {
                    message.error(result.msg || '搜索商品失败');
                }
            } else {
                // 如果没有搜索关键字，使用前端筛选
                if (selectedCategory === 'all') {
                    // 显示所有商品（分页）
                    result = await reqProducts(pageNum, PAGE_SIZE);
                    if (result.status === 0) {
                        const { total, list } = result.data;
                        setTotal(total);
                        setProducts(list);
                    }
                } else {
                    // 按分类筛选：使用已加载的所有商品数据
                    const filteredProducts = allProducts.filter(product => 
                        product.categoryId === selectedCategory || 
                        product.pCategoryId === selectedCategory
                    );
                    
                    // 前端分页
                    const startIndex = (pageNum - 1) * PAGE_SIZE;
                    const endIndex = startIndex + PAGE_SIZE;
                    const pagedProducts = filteredProducts.slice(startIndex, endIndex);
                    
                    setTotal(filteredProducts.length);
                    setProducts(pagedProducts);
                }
            }
        } catch (error) {
            console.error('加载商品失败', error);
            message.error('加载商品失败，请检查网络连接');
        } finally {
            setLoading(false);
        }
    }, [pageNum, searchName, searchType, selectedCategory, allProducts])

    useEffect(() => {
        getProducts()
    }, [getProducts])

    //更新商品状态（上架/下架）
    const updateStatus = async (pruductId, status) => {
        try {
            const result = await reqUpdateStatus(pruductId, status)
            if (result.status === 0) {
                message.success('更新商品成功')
                //更新成功后刷新列表
                getProducts()
            } else {
                message.error('更新商品状态失败: ' + (result.msg || '未知错误'))
            }
        } catch (error) {
            console.error('更新商品状态失败', error)
            message.error('更新商品状态失败: ' + error.message)
        }
    }
    const columns = [
        {
            title: '商品名称',
            dataIndex: 'name',
        },
        {
            title: '商品描述',
            dataIndex: 'desc',
        },
        {
            title: '价格',
            dataIndex: 'price',
            render: (price) => '￥' + price

        },
        {
            width: 100,
            title: '状态',
            dataIndex: 'status',
            render: (_, product) => {
                const { status, _id } = product
                return (
                    <span>
                        <Button
                            type='primary'
                            onClick={() => {
                                updateStatus(_id, status === 1 ? 2 : 1)
                            }}
                        >
                            {status === 1 ? '下架' : '上架'}
                        </Button>
                        <span>{status === 1 ? '在售' : '已下架'}</span>
                    </span>
                )
            }

        },
        {
            width: 100,
            title: '操作',
            render: (product) => ( //指定需要显示的界面标签
                <span>
                    <LinkButton onClick={() => navigate('/product/detail', { state: product })}>详情</LinkButton>
                    <LinkButton onClick={() => navigate('/product/addupdate', { state: product })}>修改</LinkButton>
                </span>
            ),
        },
    ];
    // 批量操作函数
    const handleBatchStatus = async (status) => {
        if (selectedRowKeys.length === 0) {
            message.warning('请先选择要操作的商品');
            return;
        }
        
        try {
            setBatchLoading(true);
            const result = await reqBatchUpdateStatus(selectedRowKeys, status);
            if (result.status === 0) {
                message.success(`批量${status === 1 ? '上架' : '下架'}成功`);
                setSelectedRowKeys([]);
                getProducts();
            } else {
                message.error(result.msg || '批量操作失败');
            }
        } catch (error) {
            console.error('批量操作失败:', error);
            message.error('批量操作失败');
        } finally {
            setBatchLoading(false);
        }
    };

    const handleBatchDelete = async () => {
        if (selectedRowKeys.length === 0) {
            message.warning('请先选择要删除的商品');
            return;
        }
        
        Modal.confirm({
            title: '确认批量删除',
            content: (
                <div>
                    <p>确定要删除选中的{selectedRowKeys.length}个商品吗？</p>
                    <p style={{ color: '#ff4d4f', marginTop: 8 }}>
                        <strong>警告：</strong>删除操作不可恢复，请谨慎操作！
                    </p>
                    {selectedRowKeys.length > 30 && (
                        <p style={{ color: '#faad14', marginTop: 8 }}>
                            <strong>注意：</strong>由于删除数量较多，可能需要一些时间处理。
                        </p>
                    )}
                </div>
            ),
            okText: '确定删除',
            cancelText: '取消',
            okButtonProps: { danger: true },
            onOk: async () => {
                try {
                    setBatchLoading(true);
                    const result = await reqBatchDeleteProducts(selectedRowKeys);
                    if (result.status === 0) {
                        message.success(result.msg || '批量删除成功');
                        setSelectedRowKeys([]);
                        getProducts();
                    } else {
                        message.error(result.msg || '批量删除失败');
                    }
                } catch (error) {
                    console.error('批量删除失败:', error);
                    message.error('批量删除失败: ' + error.message);
                } finally {
                    setBatchLoading(false);
                }
            }
        });
    };

    const rowSelection = {
        selectedRowKeys,
        onChange: setSelectedRowKeys,
    };

    return (
        <Card title={title} extra={extra}>
            {selectedRowKeys.length > 0 && (
                <div style={{ marginBottom: 16 }}>
                    <Space>
                        <span>已选择 {selectedRowKeys.length} 个商品</span>
                        <Button 
                            onClick={() => handleBatchStatus(1)} 
                            loading={batchLoading}
                            type="primary"
                        >
                            批量上架
                        </Button>
                        <Button 
                            onClick={() => handleBatchStatus(2)} 
                            loading={batchLoading}
                            danger
                        >
                            批量下架
                        </Button>
                        <Button 
                            onClick={handleBatchDelete} 
                            loading={batchLoading}
                            danger
                        >
                            批量删除
                        </Button>
                        <Button onClick={() => setSelectedRowKeys([])}>
                            取消选择
                        </Button>
                    </Space>
                </div>
            )}
            <Table
                bordered
                dataSource={products}
                columns={columns}
                loading={loading}
                rowKey='_id'
                rowSelection={rowSelection}
                pagination={{
                    current: pageNum, // 当前页码
                    defaultPageSize: PAGE_SIZE,
                    showQuickJumper: true,
                    total: total,
                    onChange: (page) => setPageNum(page), // 分页改变时的回调
                    showTotal: (total) => `共 ${total} 条商品`, // 显示总条数
                }}
            >
            </Table>
            <ImportModal
                visible={importModalVisible}
                onCancel={() => setImportModalVisible(false)}
                onImportSuccess={handleImportSuccess}
            />
        </Card>
    )
}
