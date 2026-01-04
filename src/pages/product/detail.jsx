import React, { useState, useEffect, useCallback } from 'react'
import { useNavigate, useLocation } from 'react-router-dom';
import { Card, List } from 'antd'
import { LeftOutlined } from '@ant-design/icons';

import logo from '../../assets/images/logo.png';
import { reqCategory } from '../../api';
/*
Product的详情子路由组件
*/
export default function ProductDetail() {
    const navigate = useNavigate();
    const location = useLocation()

    const [name1, setName1] = useState('')
    const [name2, setName2] = useState('')
    const [loading, setLoading] = useState(true)

    const { name, desc, price, detail, pCategoryId, categoryId } = location.state || {}

    const fetchCategoryNames = useCallback(async () => {
        try {
            setLoading(true)
            if (pCategoryId === '0') {//一级分类下的商品
                const result = await reqCategory(categoryId)
                setName1(result.data.name)
            } else {//二级分类下的商品
                const [result1, result2] = await Promise.all([reqCategory(pCategoryId), reqCategory(categoryId)])
                setName1(result1.data.name)
                setName2(result2.data.name)
            }
        } catch (err) {
            console.error('获取分类信息失败:', err);
        } finally {
            setLoading(false)
        }
    }, [pCategoryId, categoryId])

    useEffect(() => {
        fetchCategoryNames()
    }, [fetchCategoryNames])

    const title = (
        <span>
            <LeftOutlined
                style={{ color: '#1DA57A', marginRight: 10, fontSize: 20 }}
                onClick={() => navigate(-1)} />
            <span>商品详情</span>
        </span>
    )

    const categoryText = () => {
        if (loading) {
            return '加载中...'
        }
        if (name1 && name2) {
            return `${name1} -> ${name2}`
        } else if (name1) {
            return name1
        }
        return '未知分类'
    }

    // 定义列表数据
    const listData = [
        { label: '商品名称：', value: name },
        { label: '商品描述：', value: desc },
        { label: '商品价格：', value: price + '元' },
        { label: '所属分类：', value: categoryText() },
        {
            label: '商品图片：',
            value: (
                <div style={{ display: 'flex' }}>
                    <img src={logo} alt="商品图片1" style={{ width: 200, height: 200, border: '1px solid #002140', marginRight: 10 }} />
                    <img src={logo} alt="商品图片2" style={{ width: 200, height: 200, border: '1px solid #002140', marginRight: 10 }} />
                </div>
            ),
            isImage: true
        },
        { label: '商品详情：', value: <span dangerouslySetInnerHTML={{ __html: detail }} /> },
    ]

    return (
        <Card title={title} className="product-detail" loading={loading}>
            <List
                dataSource={listData}
                renderItem={(item) => (
                    <List.Item>
                        <span className="left">{item.label}</span>
                        <span>{item.value}</span>
                    </List.Item>
                )}
            />
        </Card>
    )
}
