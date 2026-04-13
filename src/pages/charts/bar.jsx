import React, { useState } from 'react'
import { Card, Button } from 'antd'
import ReactEcharts from 'echarts-for-react'

/*
柱状图路由
*/
export default function Bar() {
    const [sales, setSales] = useState([5, 20, 36, 10, 10, 20])
    const [stores, setStores] = useState([6, 10, 25, 10, 19, 5])

    const update = () => {
        setSales(sales.map(sale => sale + 1))
        setStores(stores.map(store => store - 1))
    }

    const getOption = () => {
        return {
            title: {
                text: 'ECharts 入门示例'
            },
            tooltip: {},
            legend: {
                data: ['销量', '库存']
            },
            xAxis: {
                data: ['衬衫', '羊毛衫', '雪纺衫', '裤子', '高跟鞋', '袜子']
            },
            yAxis: {},
            series: [
                {
                    name: '销量',
                    type: 'bar',
                    data: sales
                },
                {
                    name: '库存',
                    type: 'bar',
                    data: stores
                }
            ],
        }
    }

    return (
        <div>
            <Card>
                <Button type='primary' onClick={update}>更新</Button>
            </Card>
            <Card title='柱状图一'>
                <ReactEcharts option={getOption()} />
            </Card>
        </div>
    )
}
