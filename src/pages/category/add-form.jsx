import React, { forwardRef, useImperativeHandle, useEffect } from 'react'
import { Form, Select, Input } from 'antd'

const { Option } = Select
const AddForm = forwardRef((props, ref) => {
    // 1. 使用 Form.useForm() 创建表单实例
    const [form] = Form.useForm()
    const { categorys, parentId } = props

    // 使用 useImperativeHandle 暴露表单实例
    useImperativeHandle(ref, () => ({
        form: form
    }))

    // 当父级分类ID变化时，重置表单的parentId
    useEffect(() => {
        if (parentId) {
            form.setFieldsValue({
                parentId: parentId
            })
        }
    }, [parentId, form])

    return (
        // 2. 将 form 实例传递给 Form 组件
        <Form form={form} layout="vertical">
            <Form.Item
                name="parentId"
                label="父级分类"
                rules={[{ required: true, message: '请选择父级分类' }]}
            >
                <Select>
                    <Option value='0'>一级分类</Option>
                    {
                        categorys.map(c => <Option key={c._id} value={c._id}>{c.name}</Option>)
                    }
                </Select>
            </Form.Item>

            <Form.Item
                name="categoryName"
                label="分类名称"
                rules={[
                    { required: true, message: '请输入分类名称' },
                ]}
            >
                <Input placeholder='请输入分类名称' />
            </Form.Item>
        </Form>
    )
})

AddForm.defaultProps = {
    categorys: [],
    parentId: '0'
}

AddForm.displayName = 'AddForm'
export default AddForm