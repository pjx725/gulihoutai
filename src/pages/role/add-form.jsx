import React, { forwardRef, useImperativeHandle } from 'react'
import { Form, Input } from 'antd'

const AddForm = forwardRef((props, ref) => {
    // 1. 使用 Form.useForm() 创建表单实例
    const [form] = Form.useForm()

    // 使用 useImperativeHandle 暴露表单实例
    useImperativeHandle(ref, () => ({
        form: form
    }))

    const formItemLayout = {
        labelCol: { span: 4 },
        wrapperCol: { span: 18 },
    };

    return (
        // 2. 将 form 实例传递给 Form 组件
        <Form form={form}>
            <Form.Item
                name="roleName"
                label="角色名称"
                {...formItemLayout}
                rules={[
                    { required: true, message: '角色名称必须输入' },
                ]}
            >
                <Input placeholder='请输入角色名称' />
            </Form.Item>
        </Form>
    )
})

AddForm.displayName = 'RoleAddForm'
export default AddForm