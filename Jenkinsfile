pipeline {
    agent any

    options {
        disableConcurrentBuilds()
        skipDefaultCheckout()
        timeout(time: 30, unit: 'MINUTES')
    }

    environment {
        CI = 'true'
        GIT_CONFIG_COUNT = '3'
        GIT_CONFIG_KEY_0 = 'http.version'
        GIT_CONFIG_VALUE_0 = 'HTTP/2'
        GIT_CONFIG_KEY_1 = 'http.lowSpeedLimit'
        GIT_CONFIG_VALUE_1 = '1'
        GIT_CONFIG_KEY_2 = 'http.lowSpeedTime'
        GIT_CONFIG_VALUE_2 = '90'
    }

    stages {
        stage('检出 PR 合并结果') {
            steps {
                script { env.PR_STAGE = '检出 PR 合并结果' }
                retry(2) {
                    checkout scm
                }
                sh 'git log -1 --format="%H %P"'
            }
        }

        stage('安装前端依赖') {
            steps {
                script { env.PR_STAGE = '安装前端依赖' }
                sh 'rm -f frontend/regression-vitest.json frontend/regression-types.txt'
                sh '''
                    set -eu
                    version=v22.22.0
                    case "$(uname -m)" in
                        x86_64) arch=x64; checksum=9aa8e9d2298ab68c600bd6fb86a6c13bce11a4eca1ba9b39d79fa021755d7c37 ;;
                        aarch64|arm64) arch=arm64; checksum=1bf1eb9ee63ffc4e5d324c0b9b62cf4a289f44332dfef9607cea1a0d9596ba6f ;;
                        *) echo '不支持此 Jenkins 节点的架构'; exit 1 ;;
                    esac
                    test "$(uname -s)" = Linux
                    if [ ! -x .jenkins-node/bin/node ] || [ "$(.jenkins-node/bin/node --version)" != "$version" ]; then
                        archive="node-$version-linux-$arch.tar.xz"
                        download_dir="$(mktemp -d)"
                        trap 'rm -f "$download_dir/$archive"; rmdir "$download_dir"' EXIT
                        verify() {
                            echo "$checksum  $download_dir/$archive" | sha256sum --check --status
                        }
                        if ! curl -fsSL --connect-timeout 12 --max-time 120 "https://nodejs.org/dist/$version/$archive" -o "$download_dir/$archive" || ! verify; then
                            curl -fsSL --connect-timeout 12 --max-time 120 "https://npmmirror.com/mirrors/node/$version/$archive" -o "$download_dir/$archive"
                            verify
                        fi
                        mkdir -p .jenkins-node
                        tar -xJf "$download_dir/$archive" -C .jenkins-node --strip-components=1
                    fi
                '''
                script {
                    env.PATH = "${pwd()}/.jenkins-node/bin:${env.PATH}"
                }
                sh 'node --version && npm --version'
                dir('frontend') {
                    sh 'npm ci --legacy-peer-deps --no-audit --no-fund'
                }
            }
        }

        stage('TypeScript 类型检查') {
            steps {
                script { env.PR_STAGE = 'TypeScript 类型检查' }
                dir('frontend') {
                    script {
                        env.TYPE_CHECK_EXIT = sh(returnStatus: true, script: '''
                            set +e
                            npm run lint > regression-types.txt 2>&1
                            check_status=$?
                            cat regression-types.txt
                            exit "$check_status"
                        ''').toString()
                    }
                }
            }
        }

        stage('Vitest 回归测试') {
            steps {
                script { env.PR_STAGE = 'Vitest 回归测试' }
                dir('frontend') {
                    script {
                        env.TEST_EXIT = sh(
                            returnStatus: true,
                            script: './node_modules/.bin/vitest run --config vitest.ci.config.mjs --reporter=default --reporter=json --outputFile=regression-vitest.json'
                        ).toString()
                        if (env.TYPE_CHECK_EXIT != '0' || env.TEST_EXIT != '0') {
                            error('前端回归检查失败，请查看控制台和回归报告。')
                        }
                    }
                }
            }
        }
    }

    post {
        always {
            script {
                if (env.CHANGE_ID) {
                    catchError(buildResult: 'SUCCESS', catchInterruptions: false, message: '无法排队钉钉通知，请查看通知任务。') {
                        build job: '/taixuan-pr-dingtalk', wait: false, parameters: [
                            string(name: 'PR_NUMBER', value: env.CHANGE_ID),
                            string(name: 'PR_BUILD', value: env.BUILD_NUMBER),
                            string(name: 'PR_RESULT', value: currentBuild.currentResult),
                            string(name: 'PR_STAGE', value: env.PR_STAGE ?: '检出 PR 合并结果')
                        ]
                    }
                }
                if (fileExists('frontend')) {
                    archiveArtifacts artifacts: 'frontend/regression-types.txt,frontend/regression-vitest.json', allowEmptyArchive: true
                }
            }
        }
    }
}
