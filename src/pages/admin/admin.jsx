import React from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Layout } from 'antd';
import { useSelector } from 'react-redux';

import LeftNav from '../../components/left-nav'
import Header from '../../components/header'
import Home from '../home/home'
import Category from '../category/category'
import Product from '../product/product'
import User from '../user/user'
import Role from '../role/role'
import Line from '../charts/line'
import Bar from '../charts/bar'
import Pie from '../charts/pie'
import NotFound from '../not-found/not-found';

const { Footer, Sider, Content } = Layout;

export default function Admin() {
    const user = useSelector(state => state.user)
    //如果内存中没有存储user ==> 当前没有登录
    if (!user || !user._id) {
        //自动跳转到登录（在render()中）
        return <Navigate to='/login' />
    }
    return (
        <Layout style={{ minHeight: '100%' }}>
            <Sider>
                <LeftNav />
            </Sider>
            <Layout>
                <Header />
                <Content style={{ margin: 20, backgroundColor: '#fff' }}>
                    <Routes>
                        {/* 默认路径重定向到首页 */}
                        <Route index element={<Navigate to="home" replace />} />
                        <Route path='home' element={<Home />} />
                        <Route path='category' element={<Category />} />
                        <Route path='product/*' element={<Product />} />
                        <Route path='role' element={<Role />} />
                        <Route path='user' element={<User />} />
                        <Route path='charts/bar' element={<Bar />} />
                        <Route path='charts/line' element={<Line />} />
                        <Route path='charts/pie' element={<Pie />} />
                        <Route path="*" element={<NotFound />} />
                    </Routes>
                </Content>
                <Footer style={{ textAlign: 'center', color: '#ccc' }}>推荐使用谷歌浏览器，可以获得更佳页面操作体验</Footer>
            </Layout>
        </Layout>
    )

}
