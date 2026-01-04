import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, Select, Button, Input, Table, message } from 'antd'
import { PlusOutlined } from '@ant-design/icons';

import LinkButton from '../../components/link-button'
import { reqProducts, reqSearchProducts, reqUpdateStatus } from '../../api'

import { PAGE_SIZE } from '../../utils/constants'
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

    const handleSearch = () => {
        setPageNum(1) // 重置到第一页
        // 这里不需要调用 getProducts，因为 useEffect 会监听 pageNum 变化
    }
    const title = (
        <span>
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
                style={{ width: 150, margin: '0 15px' }}
                value={searchName}
                onChange={e => setSearchName(e.target.value)}
            />
            <Button type='primary' onClick={handleSearch}>搜索</Button>
        </span>
    )
    const extra = (
        <Button type='primary' onClick={() => { navigate('/product/addupdate') }}>
            <PlusOutlined />
            添加
        </Button>
    )
    const getProducts = useCallback(async () => {
        try {
            //如果搜索关键字有值，说明我们要做搜索分页
            let result
            if (searchName) {
                result = await reqSearchProducts({ pageNum, pageSize: PAGE_SIZE, searchName, searchType })
            } else {//一般分页请求
                result = await reqProducts(pageNum, PAGE_SIZE)
            }
            setLoading(true)
            if (result.status === 0) {
                //取出分页数据，更新状态，显示分页列表
                const { total, list } = result.data
                setTotal(total)
                setProducts(list)
            }
        } catch (error) {
            console.error('加载商品失败', error);
        } finally {
            setLoading(false)
        }
    }, [pageNum, searchName, searchType])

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
    return (
        <Card title={title} extra={extra}>
            <Table
                bordered
                dataSource={products}
                columns={columns}
                loading={loading}
                rowKey='_id'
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
        </Card>
    )
}
