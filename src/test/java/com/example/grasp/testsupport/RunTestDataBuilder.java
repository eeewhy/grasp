package com.example.grasp.testsupport;

import com.example.grasp.domain.Method;
import com.example.grasp.domain.Run;
import com.example.grasp.domain.RunKind;

/**
 * 테스트 전용 Run 빌더. 모든 필드에 EVAL 비교 테스트에서 그대로 쓸 수 있는 기본값을 채워 두고,
 * 테스트마다 다르게 할 필요가 있는 값만 override 하면 된다 (토스페이먼츠 테스트 빌더 패턴 참고).
 */
public class RunTestDataBuilder {

    private RunKind kind = RunKind.EVAL;
    private Method method = Method.PPO;
    private Integer seed = 42;
    private String evalSet = "eval-set-1";
    private String initialPose = "home";
    private String envVersion = "env-1.0";
    private String name = "테스트 실행";

    public static RunTestDataBuilder aRun() {
        return new RunTestDataBuilder();
    }

    public RunTestDataBuilder kind(RunKind kind) {
        this.kind = kind;
        return this;
    }

    public RunTestDataBuilder method(Method method) {
        this.method = method;
        return this;
    }

    public RunTestDataBuilder seed(Integer seed) {
        this.seed = seed;
        return this;
    }

    public RunTestDataBuilder evalSet(String evalSet) {
        this.evalSet = evalSet;
        return this;
    }

    public RunTestDataBuilder initialPose(String initialPose) {
        this.initialPose = initialPose;
        return this;
    }

    public RunTestDataBuilder envVersion(String envVersion) {
        this.envVersion = envVersion;
        return this;
    }

    public Run build() {
        return Run.builder()
                .owner(null)
                .name(name)
                .kind(kind)
                .method(method)
                .seed(seed)
                .evalSet(evalSet)
                .initialPose(initialPose)
                .envVersion(envVersion)
                .build();
    }
}
