import React, { useState, useCallback, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Card, Button, Table, message, Modal } from 'antd'
import moment from 'moment'
import { useSelector, useDispatch } from 'react-redux' // 添加 Redux Hooks


import { reqRoles, reqAddRole, reqUpdateRole } from '../../api'
import AddForm from './add-form'
import AuthForm from './auth-form'
import { logout } from '../../redux/actions' // 导入登出 action

/*
角色管理路由
*/
export default function Role() {
    const [roles, setRoles] = useState([]) //所有角色的列表
    const [selectedRowKeys, setSelectedRowKeys] = useState([])
    const [selectedRole, setSelectedRole] = useState(null)
    const [isShowAdd, setIsShowAdd] = useState(false) //是否显示添加界面
    const [isShowAuth, setIsShowAuth] = useState(false) //是否显示设置权限界面
    const [loading, setLoading] = useState(false)
    const [authLoading, setAuthLoading] = useState(false) // 添加专门的授权加载状态

    const addFormRef = useRef(null)
    const authFormRef = useRef(null)
    const navigate = useNavigate()

    const user = useSelector(state => state.user) // 从 Redux 获取当前用户
    const dispatch = useDispatch()


    const getRoles = useCallback(async () => {
        try {
            setLoading(true)
            const result = await reqRoles()
            if (result.status === 0) {
                const roles = result.data
                setRoles(roles)
            }
        } catch (error) {
            message.error('请求角色出错')
        } finally {
            setLoading(false)
        }
    }, [])//我们使用useCallback来缓存getRoles函数，依赖项数组为空[]，这意味着该函数只在组件挂载时创建一次

    useEffect(() => {
        getRoles()
    }, [getRoles])

    const columns = [
        {
            title: '角色名称',
            dataIndex: 'name',
        },
        {
            title: '创建时间',
            dataIndex: 'create_time',
            render: (time) => moment(time).format('YYYY-MM-DD HH:mm:ss')
        },
        {
            title: '授权时间',
            dataIndex: 'auth_time',
            render: (time) => time ? moment(time).format('YYYY-MM-DD HH:mm:ss') : '-'
        },
        {
            title: '授权人',
            dataIndex: 'auth_name',
            render: (authName) => authName || '-'
        },
    ]

    const title = (
        <span>
            <Button
                type='primary'
                onClick={() => setIsShowAdd(true)}
            >
                创建角色
            </Button> &nbsp;&nbsp;
            <Button
                type='primary'
                disabled={!selectedRole} // 当没有选中角色时禁用
                onClick={() => setIsShowAuth(true)}
            >
                设置角色权限
            </Button>
        </span>
    )

    const onRow = (role) => {
        return {
            onClick: event => {//点击行
                setSelectedRowKeys([role._id])
                setSelectedRole(role)
            }
        }
    }

    /*
    添加角色
    */
    const addRole = async () => {
        try {
            // 1. 获取表单数据
            const values = await addFormRef.current.form.validateFields()

            // 2. 显示加载状态
            setLoading(true)

            // 3. 调用API添加角色
            const result = await reqAddRole(values.roleName)

            if (result.status === 0) {
                message.success('添加角色成功')

                // 4. 关闭模态框
                setIsShowAdd(false)

                // 5. 重置表单
                addFormRef.current.form.resetFields()

                // 6. 刷新角色列表
                await getRoles()
            } else {
                message.error(result.msg || '添加角色失败')
            }
        } catch (error) {
            message.error('添加角色失败')
        } finally {
            setLoading(false)
        }
    }

    /*
    更新角色
    */
    const updateRole = async () => {
        try {
            // 1. 从AuthForm获取选中的菜单keys
            const menus = authFormRef.current.getCheckedKeys()

            // 准备更新数据
            const updateData = {
                ...selectedRole, // 保留原有属性
                menus, // 更新menus
                auth_name: user.username, // 设置授权人
                auth_time: Date.now() // 添加授权时间
            }

            // 2. 显示加载状态
            setAuthLoading(true)

            // 3. 调用API更新角色权限
            const result = await reqUpdateRole(updateData)

            if (result.status === 0) {

                //如果当前更新的是自己角色的权限，则强制退出
                if (selectedRole._id === user.role_id) {
                    dispatch(logout())
                    // 提示用户
                    message.warning('您修改了自己的角色权限，请重新登录')

                    // 跳转到登录页
                    setTimeout(() => {
                        navigate('/login', { replace: true })
                    }, 500)

                    message.success('当前用户角色权限修改了，重新登陆')
                } else {
                    message.success('设置权限成功')
                    // 4. 关闭模态框
                    setIsShowAuth(false)

                    // 5. 刷新角色列表
                    await getRoles()
                }
            } else {
                message.error(result.msg || '设置权限失败')
            }
        } catch (error) {
            console.error('更新角色权限失败:', error)
            message.error('设置权限失败')
        } finally {
            setAuthLoading(false)
        }
    }

    // 关闭模态框时的处理
    const handleAddCancel = () => {
        setIsShowAdd(false)
        // 重置表单
        if (addFormRef.current && addFormRef.current.form) {
            addFormRef.current.form.resetFields()
        }
    }

    // 关闭权限设置模态框
    const handleAuthCancel = () => {
        setIsShowAuth(false)
        // 不需要重置，因为每次打开都会重新加载当前角色的权限
    }

    return (
        <Card title={title}>
            <Table
                bordered
                rowKey="_id"
                loading={loading}
                dataSource={roles}
                columns={columns}
                pagination={{ defaultPageSize: 5, showQuickJumper: true }}
                rowSelection={{
                    type: 'radio',
                    selectedRowKeys,
                    onChange: (selectedRowKeys, selectedRows) => {
                        setSelectedRowKeys(selectedRowKeys)
                        setSelectedRole(selectedRows[0] || null)
                    },
                }}
                onRow={onRow}
            />
            <Modal
                title="添加角色"
                open={isShowAdd}
                onOk={addRole}
                onCancel={handleAddCancel}
                confirmLoading={loading}
                okText="添加"
                cancelText="取消"
            >
                <AddForm
                    ref={addFormRef}
                />
            </Modal>

            <Modal
                title="设置角色权限"
                open={isShowAuth}
                onOk={updateRole}
                onCancel={handleAuthCancel}
                confirmLoading={authLoading}
                okText="确定"
                cancelText="取消"
            >
                <AuthForm role={selectedRole} ref={authFormRef} />
            </Modal>
        </Card>
    )
}