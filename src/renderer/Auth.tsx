import {useEffect} from 'react'
import {observer} from 'mobx-react'

import {config} from './store/Config'
import {profile} from '../common/core/profile'
import {logout} from './utils/app'
import {restoreSession} from './authSession'

const Auth = observer(() => {
  const isLogin = config.isLogin
  const authNonce = config.authNonce

  useEffect(() => {
    if (isLogin) {
      restoreSession({profile, logout})
    }
  }, [isLogin, authNonce])

  return null
})

export default Auth
