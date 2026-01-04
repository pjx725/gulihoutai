import React, { forwardRef, useImperativeHandle } from 'react'
import { Form, Select, Input } from 'antd'

const Option = Select.Option
/*
添加/修改用户的form组件
*/
const UserForm = forwardRef((props, ref) => {
    const [form] = Form.useForm()
    const { roles } = props
    const user = props.user || {}

    useImperativeHandle(ref, () => ({
        form: form
    }))

    const formItemLayout = {
        labelCol: { span: 4 },
        wrapperCol: { span: 18 },
    };

    return (
        <Form form={form} {...formItemLayout}>
            <Form.Item
                name="username"
                label="用户名"
                initialValue={user.username}
            >
                <Input placeholder='请输入用户名' />
            </Form.Item>

            {
                user._id ? null : (
                    <Form.Item
                        name="password"
                        label="密码"
                        initialValue={user.password}
                    >
                        <Input type='password' placeholder='请输入密码' />
                    </Form.Item>
                )
            }

            <Form.Item
                name="phone"
                label="手机号"
                initialValue={user.phone}
            >
                <Input placeholder='请输入手机号' />
            </Form.Item>
            <Form.Item
                name="email"
                label="邮箱"
                initialValue={user.email}
            >
                <Input placeholder='请输入邮箱' />
            </Form.Item>
            <Form.Item
                name="role_id"
                label="角色"
                initialValue={user.role_id}
            >
                <Select placeholder="请选择角色">
                    {
                        roles.map(role => <Option key={role._id} value={role._id}>{role.name}</Option>)
                    }
                </Select>
            </Form.Item>
        </Form>
    )
})

UserForm.displayName = "UserForm"
export default UserForm
