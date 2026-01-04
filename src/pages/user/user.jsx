import React, { useState, useCallback, useEffect, useRef } from 'react'
import { Card, Button, Table, Modal, message } from 'antd'
import moment from 'moment'

import LinkButton from '../../components/link-button'
import { reqDeleteUser, reqUsers, reqAddOrUpdateUser } from '../../api'
import UserForm from './user-form'

/*
用户管理路由
*/
export default function User() {
    const [users, setUsers] = useState([]) //所有用户列表
    const [roles, setRoles] = useState([]) //所有角色列表
    const [isShow, setIsShow] = useState(false) //是否显示确认框
    const [user, setUser] = useState({})
    const [formKey, setFormKey] = useState(0) //用于强制重新渲染表单的key

    const userFormRef = useRef(null)
    /*
    添加/更新用户
    */
    const addOrUpdateUser = async () => {
        //1.收集输入数据
        const userForm = await userFormRef.current.form.validateFields()

        if (user && user._id) {
            userForm._id = user._id
        }

        //2.提交添加的请求
        const result = await reqAddOrUpdateUser(userForm)
        //3.更新列表显示
        if (result.status === 0) {
            message.success(`${user ? '修改' : '添加'}用户成功`)
            getUsers()
            handleCancel() //使用统一的关闭函数
        }

    }
    /*
    显示修改界面
    */
    const showUpdate = (user) => {
        setUser(user) //保存user
        setFormKey(prev => prev + 1) //增加key，强制重新渲染表单
        setIsShow(true)
    }
    /*
显示添加界面
*/
    const showAdd = () => {
        setUser({}) //去除前面保存的user
        setFormKey(prev => prev + 1) //增加key，强制重新渲染表单
        setIsShow(true)
    }
    /*
    删除指定用户
    */
    const deleteUser = (user) => {
        Modal.confirm({
            title: `确定删除${user.username}吗?`,
            onOk: async () => {
                const result = await reqDeleteUser(user._id)
                if (result.status === 0) {
                    message.success('删除用户成功')
                    await getUsers()
                }
            },
        })
    }

    // 统一的关闭处理函数
    const handleCancel = () => {
        setIsShow(false)
    }

    const getUsers = useCallback(async () => {
        try {
            const result = await reqUsers()
            if (result.status === 0) {
                const { users, roles } = result.data
                setUsers(users)
                setRoles(roles)
            }
        } catch (error) {
            message.error('获取用户失败')
        }
    }, [])
    useEffect(() => {
        getUsers()
    }, [getUsers])

    const columns = [
        {
            title: '用户名',
            dataIndex: 'username'
        },
        {
            title: '邮箱',
            dataIndex: 'email'
        },
        {
            title: '电话',
            dataIndex: 'phone'
        },
        {
            title: '注册时间',
            dataIndex: 'create_time',
            render: (time) => time ? moment(time).format('YYYY-MM-DD HH:mm:ss') : '-'
        },
        {
            title: '所属角色',
            dataIndex: 'role_id',
            render: (role_id) => {
                const role = roles.find(role => role._id === role_id);
                return role ? role.name : 'N/A';
            }
        },
        {
            title: '操作',
            render: (user) => (
                <span>
                    <LinkButton onClick={() => showUpdate(user)}>修改</LinkButton>
                    <LinkButton onClick={() => deleteUser(user)}>删除</LinkButton>
                </span>
            )
        },
    ]

    const title = <Button type='primary' onClick={showAdd}>创建用户</Button>

    return (
        <Card title={title}>
            <Table
                bordered
                rowKey="_id"
                dataSource={users}
                columns={columns}
                pagination={{ defaultPageSize: 5, showQuickJumper: true }}
            />
            <Modal
                title={user._id ? '修改用户' : '添加用户'}
                open={isShow}
                onOk={addOrUpdateUser}
                onCancel={handleCancel}
                okText="确定"
                cancelText="取消"
            >
                <UserForm key={`user-form-${formKey}`} ref={userFormRef} roles={roles} user={user} />
            </Modal>

        </Card>
    )
}
