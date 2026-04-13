/*
redux最核心的管理对象store
*/
import { legacy_createStore, applyMiddleware } from 'redux'
import { composeWithDevTools } from '@redux-devtools/extension'
import { thunk } from 'redux-thunk'
import reducer from './reducer'

export default legacy_createStore(reducer, composeWithDevTools(applyMiddleware(thunk)))
