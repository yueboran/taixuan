pipeline {
    agent any

    options {
        disableConcurrentBuilds()
        timeout(time: 30, unit: 'MINUTES')
    }

    environment {
        CI = 'true'
        TYPE_CHECK_EXIT = 'not-run'
        TEST_EXIT = 'not-run'
    }

    stages {
        stage('安装前端依赖') {
            steps {
                sh 'rm -f frontend/regression-vitest.json frontend/regression-types.txt'
                sh 'node --version && npm --version'
                dir('frontend') {
                    sh 'npm ci --no-audit --no-fund'
                }
            }
        }

        stage('TypeScript 类型检查') {
            steps {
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
            archiveArtifacts artifacts: 'frontend/regression-types.txt,frontend/regression-vitest.json', allowEmptyArchive: true
            script {
                env.REGRESSION_RESULT = currentBuild.currentResult
                if (fileExists('scripts/jenkins-dingtalk.mjs')) {
                    sh(returnStatus: true, script: 'node scripts/jenkins-dingtalk.mjs --preview')
                    try {
                        withCredentials([string(credentialsId: 'taixuan-dingtalk-regression', variable: 'DINGTALK_ROBOT')]) {
                            sh 'node scripts/jenkins-dingtalk.mjs'
                        }
                    } catch (org.jenkinsci.plugins.workflow.steps.FlowInterruptedException interrupted) {
                        throw interrupted
                    } catch (Exception ignored) {
                        echo '钉钉通知未送达。请核对 taixuan-dingtalk-regression 凭据和 Jenkins 到钉钉的连接。'
                    }
                }
            }
        }
    }
}
