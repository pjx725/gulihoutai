import React, { forwardRef, useImperativeHandle, useEffect } from 'react'
import { Form, Input } from 'antd'

const UpdateForm = forwardRef((props, ref) => {
    // 1. 使用 Form.useForm() 创建表单实例
    const [form] = Form.useForm()
    const { categoryName, setForm } = props

    //组件挂载时，将表单实例通过 setForm 传递给父组件
    useEffect(() => {
        if (setForm) {
            setForm(form)
        }
    }, [setForm, form])
    // 当 categoryName 变化时，更新表单字段值
    useEffect(() => {
        form.setFieldsValue({
            categoryName: categoryName
        });
    }, [form, categoryName])

    //向父组件暴露表单实例
    useImperativeHandle(ref, () => ({
        form: form
    }))

    return (
        // 2. 将 form 实例传递给 Form 组件
        <Form form={form} layout="vertical">
            <Form.Item
                name="categoryName"
                label="分类名称"
                rules={[
                    { required: true, message: '请输入分类名称' },
                ]}
            >
                <Input placeholder='请输入分类名称' allowClear />
            </Form.Item>
        </Form>
    )
})

// 默认 props
UpdateForm.defaultProps = {
    categoryName: ''
};

export default UpdateForm
