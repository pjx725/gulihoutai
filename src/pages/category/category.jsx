import React, { useEffect, useState, useRef, useCallback } from 'react'
import { Card, Button, Table, Modal, message } from 'antd';
import { PlusOutlined, RightOutlined } from '@ant-design/icons';

import LinkButton from '../../components/link-button';
import { reqCategorys, reqAddCategory, reqUpdateCategory } from '../../api';
import AddForm from './add-form'
import UpdateForm from './update-form'

/*
商品分类路由
*/
export default function Category() {
    const [categorys, setCategorys] = useState([])
    const [subCategorys, setSubCategorys] = useState([])
    const [loading, setLoading] = useState(false)
    const [parentId, setParentId] = useState('0')
    const [parentName, setParentName] = useState('')
    const [isModalOpen, setIsModalOpen] = useState(0);//表示添加/更新的确认框是否显示，0：都不显示，1：显示添加，2：显示更新
    const [currentCategory, setCurrentCategory] = useState({})//当前正在更新的分类对象

    const addFormRef = useRef(null)
    const updateFormRef = useRef(null)

    // 加载分类数据的函数
    const getCategorys = useCallback(async () => {
        try {
            //在发请求前，显示loading
            setLoading(true)
            const data = await reqCategorys(parentId);
            if (parentId === '0') {
                setCategorys(data || []);
            } else {
                setSubCategorys(data || [])
            }
            //请求完成后，隐藏loading
            setLoading(false)
        } catch (error) {
            console.error('加载分类失败:', error);
            setLoading(false)
            // ajax函数已经统一处理了错误，这里可以不用再处理
        }
    }, [parentId])

    useEffect(() => {
        getCategorys()
    }, [getCategorys])

    const showAdd = () => {
        setIsModalOpen(1);
    }
    const showUpdate = (category) => {
        //保存分类对象
        // console.log('category', category)
        setCurrentCategory(category)
        //更新状态
        setIsModalOpen(2);
    }

    const addCategory = async () => {
        try {
            const form = addFormRef.current?.form
            if (!form) {
                message.error('表单未初始化')
                return
            }
            const values = await form.validateFields()

            // 使用表单中的 parentId，而不是当前页面的 parentId
            const result = await reqAddCategory(values.categoryName, values.parentId)
            if (result.status === 0) {
                message.success('添加成功')
                setIsModalOpen(0) // 关闭模态框
                form.resetFields() // 重置表单
                if (values.parentId === parentId) {
                    // 如果添加的分类就是当前分类列表下的分类，重新获取当前分类列表显示
                    getCategorys()
                } else if (values.parentId === '0') {
                    // 如果在二级分类列表下添加一级分类，重新获取一级分类列表，但不需要显示
                    const data = await reqCategorys('0');
                    setCategorys(data || []);
                }
            } else {
                message.error(result.msg || '添加失败')
            }
        } catch (error) {
            console.error('添加分类失败:', error)
            if (error.errorFields) {
                message.error('请填写完整信息')
            }
        }
    };

    const updateCategory = async () => {
        try {
            const form = updateFormRef.current?.form //updateFormRef.current 获取子组件传递过来的ref对象，再通过 .form 获取表单实例
            if (!form) {
                message.error('表单未初始化')
                return
            }
            const values = await form.validateFields()
            const params = {
                categoryId: currentCategory._id, // 从当前分类对象获取ID
                categoryName: values.categoryName // 从表单获取分类名称
            }
            const result = await reqUpdateCategory(params)
            if (result.status === 0) {
                message.success('更新成功')
                setIsModalOpen(0)
                form.resetFields() // 重置表单
                setCurrentCategory({})// 清空当前分类
                getCategorys()
            } else {
                message.error(result.msg || '更新失败')
            }
        } catch (error) {
            console.error('更新分类失败:', error)
            if (error.errorFields) {
                message.error('请填写完整信息')
            }
        }
    };

    const handleCancel = () => {
        setIsModalOpen(0);
    };

    const showSubCategorys = (category) => {
        setParentId(category._id)
        setParentName(category.name)
    }
    const showCategorys = () => {
        setParentId('0')
        setParentName('')
    }
    // 组件挂载时加载数据
    useEffect(() => {
    }, []);

    const columns = [
        {
            title: '分类的名称',
            dataIndex: 'name', //显示数据对应的属性名
            key: 'name',
        },
        {
            title: '操作',
            width: 300,
            render: (category) => ( //指定需要显示的界面标签
                <span>
                    <LinkButton onClick={() => showUpdate(category)}>修改分类</LinkButton>
                    {parentId === '0' ?
                        <LinkButton onClick={() => showSubCategorys(category)}>
                            查看子分类
                        </LinkButton> : null}
                </span>
            ),
        },
    ];

    const title = parentId === '0' ? "一级分类列表" : (
        <span>
            <LinkButton onClick={showCategorys}>一级分类列表</LinkButton>
            <RightOutlined style={{ marginRight: 5 }} />
            <span>{parentName}</span>
        </span>
    )
    const extra = (
        <Button type='primary' onClick={showAdd}>
            <PlusOutlined />
            添加
        </Button>
    )

    return (
        <div>
            <Card title={title} extra={extra}>
                <Table
                    bordered
                    rowKey="_id"
                    loading={loading}
                    dataSource={parentId === '0' ? categorys : subCategorys}
                    columns={columns}
                    pagination={{ defaultPageSize: 5, showQuickJumper: true }}
                    key={parentId} />
                <Modal
                    title="添加分类"
                    closable={{ 'aria-label': 'Custom Close Button' }}
                    open={isModalOpen === 1}
                    onOk={addCategory}
                    onCancel={handleCancel}
                    key={`add-modal-${parentId}-${isModalOpen}`}
                >
                    <AddForm
                        ref={addFormRef}
                        categorys={categorys}
                        parentId={parentId}
                    />
                </Modal>
                <Modal
                    title="更新分类"
                    closable={{ 'aria-label': 'Custom Close Button' }}
                    open={isModalOpen === 2}
                    onOk={updateCategory}
                    onCancel={handleCancel}
                >
                    <UpdateForm
                        ref={updateFormRef}
                        categoryName={currentCategory.name}
                    />
                </Modal>
            </Card>
        </div>
    )
}
