import React from 'react'
import {Route, Routes} from 'react-router-dom'
import { useEffect } from 'react'
import Home from './pages/Home'
import Auth from './pages/Auth'
import InterviewPage from './pages/InterviewPage'
import axios from 'axios'
import { useDispatch } from 'react-redux'
import { setUserData } from './redux/userSlice'
import InterviewHistory from './pages/InterviewHistory'
import Pricing from './pages/Pricing'
import InterviewReport from './pages/InterviewReport'

export const ServerUrl = "http://localhost:8000"

function App() {

  const dispatch = useDispatch()

  useEffect(() => {
    const getUser = async () => {
      try{
        const result = await axios.get(ServerUrl + "/api/user/current-user", {withCredentials:true})
        dispatch(setUserData(result.data))
      } catch (error){
        console.log(error);
        dispatch(setUserData(null))
      }
    }
    getUser()
  },[dispatch])





  // const [user, setUser] = useState(null)
  // const [loading, setLoading] = useState(true)
  // const navigate = useNavigate()
  // const location = useLocation()

  // useEffect(() => {
  //   const checkAuth = async () => {
  //     try {
  //       const result = await axios.get(ServerUrl + "/api/user/current-user", { withCredentials: true })
  //       setUser(result.data)
  //     } catch (error) {
  //       setUser(null)
  //     } finally {
  //       setLoading(false)
  //     }
  //   }
  //   checkAuth()
  // }, [])

  // useEffect(() => {
  //   if (!loading) {
  //     if (!user && location.pathname !== '/auth') {
  //       navigate('/auth')
  //     } else if (user && location.pathname === '/auth') {
  //       navigate('/')
  //     }
  //   }
  // }, [user, loading, location.pathname, navigate])

  // if (loading) {
  //   return (
  //     <div className="w-full min-h-screen bg-[#f3f3f3] flex items-center justify-center">
  //       <div className="flex flex-col items-center gap-4">
  //         <div className="w-12 h-12 border-4 border-black border-t-transparent rounded-full animate-spin"></div>
  //         <p className="text-gray-500 font-medium">Loading your profile...</p>
  //       </div>
  //     </div>
  //   )
  // }

  return (
    <Routes>
      <Route path='/' element={<Home />} />
      <Route path='/auth' element={<Auth />} />
      <Route path='/interview' element={<InterviewPage />} />
      <Route path='/history' element={<InterviewHistory />} />
      <Route path='/pricing' element={<Pricing />} />
      <Route path='/report/:id' element={<InterviewReport />} />
    </Routes>
  )
}

export default App