import React from 'react';
import { ConfigProvider } from 'antd';
import { BrowserRouter, Route, Routes, Navigate } from 'react-router-dom'
import Login from './pages/login/login';
import Admin from './pages/admin/admin';
// import Home from './pages/home/home'
// import Category from './pages/category/category'
// import Product from './pages/product/product'
// import User from './pages/user/user'
// import Role from './pages/role/role'
// import Line from './pages/charts/line'
// import Bar from './pages/charts/bar'
// import Pie from './pages/charts/pie'

export default function App() {
    return (
        <ConfigProvider theme={{ token: { colorPrimary: '#1DA57A' } }}>
            <BrowserRouter>
                <Routes>
                    <Route path='/login' element={<Login />} />
                    {/* 管理后台 - 所有后台页面都在这里 */}
                    <Route path='/*' element={<Admin />} />
                    {/* <Route element={<Admin />}>
                        <Route path='/home' element={<Home />} />
                        <Route path='/category' element={<Category />} />
                        <Route path='/product/*' element={<Product />} />
                        <Route path='/role' element={<Role />} />
                        <Route path='/user' element={<User />} />
                        <Route path='/charts/bar' element={<Bar />} />
                        <Route path='/charts/line' element={<Line />} />
                        <Route path='/charts/pie' element={<Pie />} />
                    </Route> */}
                    {/* 根路径重定向到管理后台首页 */}
                    <Route path="/" element={<Navigate to="/home" replace />} />
                </Routes>
            </BrowserRouter>
        </ConfigProvider>
    );
}