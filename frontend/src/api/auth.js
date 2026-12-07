import request from '@/utils/request'

/**
 * 登录请求
 */
export function loginApi(data) {
  return request({
    url: '/api/auth/login',
    method: 'post',
    data
  })
}
/** 修改个人信息 */
export function updateUserInfoApi(data) {
  return request({
    url: '/api/user/update',
    method: 'put',
    data
  })
}