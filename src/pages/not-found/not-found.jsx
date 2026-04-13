import React from 'react'
import { Button, Row, Col } from 'antd'
import { useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'

import { setHeadTitle } from '../../redux/actions'
import './not-found.css'


export default function NotFound() {
    const navigate = useNavigate()
    const dispatch = useDispatch()

    const goHome = () => {
        dispatch(setHeadTitle('首页'))
        navigate('/home', { replace: true })
    }
    return (
        <Row className='not-found'>
            <Col span={12} className='left'></Col>
            <Col span={12} className='right'>
                <h1>404</h1>
                <h2>抱歉，你访问的页面不存在</h2>
                <div>
                    <Button type='primary' onClick={goHome}>
                        回到首页
                    </Button>
                </div>
            </Col>
        </Row>
    )
}
