import React from 'react'
import { Routes, Route } from 'react-router-dom'

import ProductHome from './home'
import ProductAddUpdate from './add-update'
import ProductDetail from './detail'
import ProductUpload from './upload'
import './product.css'

/*
商品路由
*/
export default function Product() {
    return (
        <Routes>
            <Route index element={<ProductHome />} />
            <Route path="addupdate" element={<ProductAddUpdate />} />
            <Route path="detail" element={<ProductDetail />} />
            <Route path="upload" element={<ProductUpload />} />
        </Routes>
    )
}
