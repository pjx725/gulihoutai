import React, { useMemo, useEffect, useCallback } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Menu, message } from 'antd'
import { useDispatch, useSelector } from 'react-redux'

import './index.css'
import logo from '../../assets/images/logo.png'
import menuList from '../../config/menuConfig'
import { setHeadTitle } from '../../redux/actions'

const iconMap = {
    HomeOutlined: require('@ant-design/icons').HomeOutlined,
    AppstoreOutlined: require('@ant-design/icons').AppstoreOutlined,
    BarsOutlined: require('@ant-design/icons').BarsOutlined,
    ToolOutlined: require('@ant-design/icons').ToolOutlined,
    UserOutlined: require('@ant-design/icons').UserOutlined,
    SafetyCertificateOutlined: require('@ant-design/icons').SafetyCertificateOutlined,
    AreaChartOutlined: require('@ant-design/icons').AreaChartOutlined,
    BarChartOutlined: require('@ant-design/icons').BarChartOutlined,
    LineChartOutlined: require('@ant-design/icons').LineChartOutlined,
    PieChartOutlined: require('@ant-design/icons').PieChartOutlined,
};

const getIcon = (name) => {
    const Component = iconMap[name];
    return Component ? <Component /> : null;
};

// 判断当前登陆用户对item是否有权限
const hasAuth = (item, user) => {
    const { key, isPublic } = item

    // 如果用户未登录，没有权限
    if (!user || !user._id) {
        return false
    }

    const username = user.username

    // 1.如果当前用户是admin
    if (username === 'admin') {
        return true
    }

    // 2.如果当前item是公开的
    if (isPublic) {
        return true
    }

    // 检查用户是否有角色信息
    if (!user.role || !user.role.menus) {
        return false
    }

    const menus = user.role.menus

    // 3.当前用户有此item的权限：key有没有在menus中
    if (menus.indexOf(key) !== -1) {
        return true
    }

    // 4.如果当前用户有此item的某个子item的权限
    if (item.children) {
        return !!item.children.find(child => menus.indexOf(child.key) !== -1)
    }

    return false
}

// 过滤菜单，只返回有权限的菜单项
const filterMenu = (list, user) => {
    return list.filter(item => {
        // 检查当前项是否有权限
        if (!hasAuth(item, user)) {
            return false
        }

        // 如果有子菜单，递归过滤
        if (item.children && item.children.length > 0) {
            const filteredChildren = filterMenu(item.children, user)
            // 如果过滤后子菜单为空，则不显示该父菜单
            if (filteredChildren.length === 0) {
                return false
            }
            item.children = filteredChildren
        }

        return true
    })
}

const getDefaultOpenKeys = (list, currentPath) => {
    for (const item of list) {
        if (!item.children) continue
        if (item.children.some(child => currentPath.startsWith(child.key))) {
            return [item.key]
        }
    }
    return []
}

// 检查当前路径是否有权限访问
const checkPathPermission = (path, menuList, user) => {
    // 如果用户未登录，没有权限
    if (!user || !user._id) {
        return false
    }

    const username = user.username

    // admin用户拥有所有权限
    if (username === 'admin') {
        return true
    }

    // 检查用户是否有角色信息
    if (!user.role || !user.role.menus) {
        return false
    }

    const menus = user.role.menus

    // 查找路径对应的菜单项
    const findMenuItem = (menuItems, targetPath) => {
        for (const item of menuItems) {
            // 检查是否匹配当前路径
            if (item.key === targetPath) {
                return item
            }

            // 检查是否是公开菜单
            if (item.isPublic && item.key === targetPath) {
                return item
            }

            // 递归检查子菜单
            if (item.children) {
                const found = findMenuItem(item.children, targetPath)
                if (found) {
                    return found
                }
            }
        }
        return null
    }

    // 查找当前路径对应的菜单项
    let menuItem = findMenuItem(menuList, path)

    // 如果没有找到直接匹配的菜单项，尝试匹配父路径（例如商品详情页）
    if (!menuItem) {
        // 处理商品详情页情况
        if (path.startsWith('/product/')) {
            menuItem = findMenuItem(menuList, '/product')
        } else {
            // 尝试查找父路径
            const pathParts = path.split('/').filter(Boolean)
            if (pathParts.length > 1) {
                for (let i = pathParts.length - 1; i > 0; i--) {
                    const testPath = '/' + pathParts.slice(0, i).join('/')
                    const testItem = findMenuItem(menuList, testPath)
                    if (testItem) {
                        menuItem = testItem
                        break
                    }
                }
            }
        }
    }

    // 如果找到菜单项，检查权限
    if (menuItem) {
        // 如果是公开菜单，允许访问
        if (menuItem.isPublic) {
            return true
        }

        // 检查用户是否有该菜单项的权限
        return menus.indexOf(menuItem.key) !== -1
    }

    // 如果没有找到对应的菜单项，默认允许访问（可能是其他特殊页面）
    return true
}

export default function LeftNav() {
    const location = useLocation()
    const navigate = useNavigate()
    const dispatch = useDispatch()
    const user = useSelector(state => state.user)

    // 根据当前路由查找对应的标题
    const findTitleByPath = useCallback((path, menuItems) => {
        for (const item of menuItems) {
            // 精确匹配
            if (item.key === path) {
                return item.title
            }

            // 商品详情页等子路由匹配
            if (path.startsWith('/product/') && item.key === '/product') {
                return item.title
            }

            // 检查子菜单
            if (item.children) {
                const childTitle = findTitleByPath(path, item.children)
                if (childTitle) {
                    return childTitle
                }
            }
        }
        return null
    }, [])

    // 监听路由变化，更新标题
    useEffect(() => {
        if (user && user._id) {
            const currentPath = location.pathname
            const title = findTitleByPath(currentPath, menuList)
            if (title) {
                dispatch(setHeadTitle(title))
            }
        }
    }, [location.pathname, user, dispatch, findTitleByPath])

    // 检查用户是否登录
    useEffect(() => {
        if (!user || !user._id) {
            navigate('/login')
            return
        }

        // 检查当前路径是否有权限访问
        const currentPath = location.pathname
        const hasPermission = checkPathPermission(currentPath, menuList, user)

        if (!hasPermission) {
            message.warning('您没有访问该页面的权限')
            navigate('/home')
        }
    }, [location.pathname, navigate, user])

    // 过滤菜单，只显示有权限的菜单项
    const filteredMenuList = useMemo(() => {
        if (!user || !user._id) {
            return []
        }
        return filterMenu(menuList, user)
    }, [user])

    // 获取菜单节点（使用 useCallback 缓存）
    const getMenuNodes = useCallback((list) => {
        return list.map(item => ({
            key: item.key,
            icon: getIcon(item.icon),
            label: item.children ? (
                <span>{item.title}</span>
            ) : (
                <Link to={item.key} onClick={() => dispatch(setHeadTitle(item.title))}>
                    {item.title}
                </Link>
            ),
            children: item.children ? getMenuNodes(item.children) : undefined,
        }));
    }, [dispatch]) // 依赖 dispatch

    // 获取菜单节点
    const menuItems = useMemo(() =>
        getMenuNodes(filteredMenuList),
        [filteredMenuList, getMenuNodes]) // 依赖 filteredMenuList 和 getMenuNodes

    // 获取默认展开的菜单
    const defaultOpenKeys = useMemo(() =>
        getDefaultOpenKeys(filteredMenuList, location.pathname),
        [filteredMenuList, location.pathname])

    // 获取选中的菜单key
    const getSelectedKey = () => {
        const path = location.pathname

        // 如果是商品详情页，返回商品管理菜单的key
        if (path.startsWith('/product/')) {
            return '/product'
        }

        // 在过滤后的菜单中查找匹配的key
        const findKey = (menuItems) => {
            for (const item of menuItems) {
                if (path === item.key) {
                    return item.key
                }
                if (item.children) {
                    const childKey = findKey(item.children)
                    if (childKey) {
                        return childKey
                    }
                }
            }
            return null
        }

        return findKey(filteredMenuList) || path
    }

    const selectedKey = getSelectedKey()

    // 如果用户未登录或没有权限的菜单，显示空状态
    if (!user || !user._id || filteredMenuList.length === 0) {
        return (
            <div className='left-nav'>
                <Link to="/" className='left-nav-header'>
                    <img src={logo} alt="logo" />
                    <h1>硅谷后台</h1>
                </Link>
                <div style={{
                    color: '#fff',
                    padding: '20px',
                    textAlign: 'center',
                    fontSize: '14px'
                }}>
                    {!user || !user._id ? '请先登录' : '暂无菜单权限'}
                </div>
            </div>
        )
    }

    return (
        <div className='left-nav'>
            <Link to="/" className='left-nav-header'>
                <img src={logo} alt="logo" />
                <h1>硅谷后台</h1>
            </Link>

            <Menu
                mode="inline"
                theme="dark"
                selectedKeys={[selectedKey]}
                defaultOpenKeys={defaultOpenKeys}
                items={menuItems}
            />
        </div>
    );
}