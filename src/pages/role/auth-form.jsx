import React, { forwardRef, useState, useEffect, useImperativeHandle, useMemo } from 'react'
import { Form, Input, Tree } from 'antd'

import menuList from '../../config/menuConfig'

const AuthForm = forwardRef((props, ref) => {
    const { role } = props
    const [checkedKeys, setCheckedKeys] = useState([])

    // 构建树数据，添加平台权限根节点
    const { treeData, allMenuKeys } = useMemo(() => {
        // 转换菜单数据
        const convertMenuToTreeData = (menus) => {
            return menus.map(menu => ({
                title: menu.title,
                key: menu.key,
                children: menu.children ? convertMenuToTreeData(menu.children) : undefined
            }))
        }

        const menuTreeData = convertMenuToTreeData(menuList)

        // 获取所有菜单keys（不包括根节点）
        const getAllKeys = (nodes) => {
            let keys = []
            nodes.forEach(node => {
                keys.push(node.key)
                if (node.children && node.children.length > 0) {
                    keys = keys.concat(getAllKeys(node.children))
                }
            })
            return keys
        }

        const allMenuKeys = getAllKeys(menuTreeData)

        // 构建树数据，添加平台权限根节点
        const treeData = [{
            title: '平台权限',
            key: 'platform-permission',
            children: menuTreeData,
        }]

        return { treeData, allMenuKeys }
    }, [])

    // 设置初始选中的节点
    useEffect(() => {
        if (role && role.menus) {
            const menuKeys = role.menus

            // 如果所有菜单都被选中，则添加平台权限根节点
            const isAllSelected = allMenuKeys.length === menuKeys.length
            setCheckedKeys(isAllSelected ? [...menuKeys, 'platform-permission'] : menuKeys)
        }
    }, [role, allMenuKeys])

    // 树节点选中事件
    const onCheck = (checkedKeysValue, info) => {
        const { node, checked } = info

        if (node.key === 'platform-permission') {
            // 点击平台权限节点
            if (checked) {
                // 选中所有菜单节点和平台权限节点
                setCheckedKeys([...allMenuKeys, 'platform-permission'])
            } else {
                // 取消所有选中
                setCheckedKeys([])
            }
        } else {
            // 点击普通菜单节点
            let newCheckedKeys = [...checkedKeysValue]

            // 检查是否所有菜单节点都被选中了
            const selectedMenuKeys = newCheckedKeys.filter(key => key !== 'platform-permission')
            const isAllSelected = selectedMenuKeys.length === allMenuKeys.length

            // 更新平台权限节点的选中状态
            if (isAllSelected && !newCheckedKeys.includes('platform-permission')) {
                newCheckedKeys.push('platform-permission')
            } else if (!isAllSelected && newCheckedKeys.includes('platform-permission')) {
                newCheckedKeys = newCheckedKeys.filter(key => key !== 'platform-permission')
            }

            setCheckedKeys(newCheckedKeys)
        }
    }

    // 暴露给父组件的方法 - 获取选中的菜单keys（排除平台权限根节点）
    useImperativeHandle(ref, () => ({
        getCheckedKeys: () => {
            // 返回时过滤掉平台权限根节点
            return checkedKeys.filter(key => key !== 'platform-permission')
        }
    }))

    const formItemLayout = {
        labelCol: { span: 4 },
        wrapperCol: { span: 18 },
    };

    return (
        <div>
            <Form.Item
                label="角色名称"
                {...formItemLayout}
            >
                <Input value={role?.name || ''} disabled />
            </Form.Item>

            <Form.Item
                label="权限设置"
                {...formItemLayout}
                extra="勾选需要授权的菜单权限"
            >
                <div style={{
                    maxHeight: '400px',
                    overflowY: 'auto',
                    border: '1px solid #d9d9d9',
                    borderRadius: '4px',
                    padding: '8px'
                }}>
                    <Tree
                        checkable
                        defaultExpandAll={true}
                        checkedKeys={checkedKeys}
                        onCheck={onCheck}
                        treeData={treeData}
                    />
                </div>
            </Form.Item>
        </div>
    )
})

AuthForm.displayName = 'AuthForm'
export default AuthForm