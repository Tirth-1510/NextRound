import React from 'react'
import { useState, useEffect } from 'react'
import { useSelector } from 'react-redux'
import { FaTimes } from 'react-icons/fa'
import Auth from '../pages/Auth'

function AuthModel({onClose}) {

    const {userData} = useSelector((state)=> state.user)
    const [showIcon, setShowIcon] = useState(false);

    useEffect(() => {
        setTimeout(() => {
            setShowIcon(true)
        }, 1000)
    })

    useEffect(() => {
        if(userData){
            onClose()
        }
    },[userData, onClose])

  return (
    <div className='fixed inset-0 z-[999] flex items-center justify-center bg-black/10 backdrop-blur-sm px-4'>
        <div className='relative w-full max-w-md'>
            <button 
             onClick={onClose}
             className='absolute top-8 right-5 text-gray-800 hover:text-black text-xl'>
                {showIcon && <FaTimes size={18}/>}
            
            </button>
            <Auth isModel={true}/>

        </div>
    </div>
  )
}

export default AuthModel