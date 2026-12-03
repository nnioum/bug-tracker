import { useEffect, useState } from 'react'
import { getSoftwareList } from '../api/software.js'

export default function SoftwarePage() {
    const [softwareList, setSoftwareList] = useState([])
    const [status, setStatus] = useState('loading')
    const [loadError, setLoadError] = useState('')
    const [reloadKey, setReloadKey] = useState(0)

    useEffect(() => {
        let ignore = false

        getSoftwareList()
            .then((items) => {
                if (ignore) {
                    return
                }
                setSoftwareList([...items].sort((a, b) => a.id - b.id))
                setStatus('ready')
            })
            .catch((error) => {
                if (ignore) {
                    return
                }
                setLoadError(error.message)
                setStatus('error')
            })

        return () => {
            ignore = true
        }
    }, [reloadKey])

    function retryLoad() {
        setStatus('loading')
        setReloadKey(reloadKey + 1)
    }

    return (
        <>
            <h1>Программное обеспечение</h1>

            {status === 'loading' && (
                <div className="software-empty">
                    <p>Загрузка…</p>
                </div>
            )}

            {status === 'error' && (
                <div className="software-empty">
                    <p>Не удалось загрузить список ПО</p>
                    <p>{loadError}</p>
                    <button type="button" className="plan-button" onClick={retryLoad}>
                        Повторить
                    </button>
                </div>
            )}

            {status === 'ready' && softwareList.length === 0 && (
                <div className="software-empty">
                    <p>ПО пока нет</p>
                    <p>Добавьте первое ПО, чтобы можно было создавать тикеты</p>
                </div>
            )}

            {status === 'ready' && softwareList.length > 0 && (
                <div className="software-table-container">
                    <table className="software-table">
                        <thead>
                            <tr>
                                <th scope="col">Название</th>
                                <th scope="col">Версия</th>
                                <th scope="col">Репозиторий</th>
                            </tr>
                        </thead>
                        <tbody>
                            {softwareList.map((item) => (
                                <tr key={item.id}>
                                    <td>{item.name}</td>
                                    <td>{item.version}</td>
                                    <td>
                                        {item.repositoryUrl ? (
                                            <a href={item.repositoryUrl}>
                                                {item.repositoryUrl.replace(/^https?:\/\//, '')}
                                            </a>
                                        ) : (
                                            '—'
                                        )}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </>
    )
}